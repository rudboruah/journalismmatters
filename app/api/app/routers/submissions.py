from __future__ import annotations

import json
import re
import threading
import uuid
from typing import Annotated, Any, Literal

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel, EmailStr, Field, field_validator, model_validator

from app.core.constants import (
    CASE_TYPES,
    EDITORIAL_SEAL_ROLES,
    RELATIONSHIPS,
    SUBMISSION_STATUSES,
    VERIFICATION_CHECKS,
)
from app.core.deps import require_auth, require_page, require_roles
from app.core.errors import HttpError
from app.db.database import get_db, row_to_dict, rows_to_dicts
from app.services.email_notifications import notify_submission_received, notify_submission_status
from app.services.research import enqueue_distillation, enqueue_research
from app.services.submission_analysis import analyze_submission

router = APIRouter(tags=["submissions"])

CaseType = Literal["impact", "bearing_witness", "both", "unclear"]
UUID_RE = re.compile(
    r"^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$",
    re.IGNORECASE,
)


def escape_like(s: str) -> str:
    return re.sub(r"[\\%_]", lambda m: f"\\{m.group(0)}", s)


def resolve_submission_pk(key: str) -> int:
    """Accept public UUID (preferred) or legacy integer id."""
    key = (key or "").strip()
    with get_db() as conn:
        if UUID_RE.match(key):
            row = conn.execute("SELECT id FROM submissions WHERE uuid = ?", (key.lower(),)).fetchone()
        elif key.isdigit():
            row = conn.execute("SELECT id FROM submissions WHERE id = ?", (int(key),)).fetchone()
        else:
            row = conn.execute("SELECT id FROM submissions WHERE uuid = ?", (key,)).fetchone()
        if not row:
            raise HttpError(404, "Submission not found")
        return int(row["id"])


def parse_json_field(value, fallback):
    if value is None:
        return fallback
    if not isinstance(value, str):
        return value
    try:
        return json.loads(value)
    except Exception:
        return fallback


def shape_submission(row: dict[str, Any]) -> dict[str, Any]:
    linked = None
    # Inactive/deactivated stories no longer lock the nomination.
    if row.get("linked_story_id") and int(row.get("linked_story_active") or 0) == 1:
        linked = {
            "id": row["linked_story_id"],
            "slug": row.get("linked_story_slug") or "",
            "title": row.get("linked_story_title") or "",
            "status": row.get("linked_story_status") or "draft",
        }
    out = {
        **row,
        "evidence_urls": parse_json_field(row.get("evidence_urls"), []),
        "ai_analysis": parse_json_field(row.get("ai_analysis"), None),
        "verification_checklist": parse_json_field(row.get("verification_checklist"), {}),
        "assigned_to_name": row.get("assigned_to_name"),
        "sealed_by_name": row.get("sealed_by_name"),
        "research_status": row.get("research_status") or "idle",
        "research_stage": row.get("research_stage") or "idle",
        "draft_story_id": linked["id"] if linked else None,
        "linked_story": linked,
    }
    for key in (
        "linked_story_id",
        "linked_story_slug",
        "linked_story_title",
        "linked_story_status",
        "linked_story_active",
    ):
        out.pop(key, None)
    return out


SUBMISSION_SELECT = """
  SELECT s.*, u.name AS assigned_to_name, sealer.name AS sealed_by_name,
         (SELECT COUNT(*) FROM submission_notes n WHERE n.submission_id = s.id) AS notes_count,
         st.id AS linked_story_id, st.slug AS linked_story_slug,
         st.title AS linked_story_title, st.status AS linked_story_status,
         COALESCE(st.active, 1) AS linked_story_active
  FROM submissions s
  LEFT JOIN users u ON u.id = s.assigned_to
  LEFT JOIN users sealer ON sealer.id = s.sealed_by
  LEFT JOIN stories st ON st.id = s.draft_story_id
"""


@router.get("/submissions/meta")
def submissions_meta():
    return {
        "case_types": [
            {
                "key": "impact",
                "label": "Impact",
                "description": "Reporting led to a concrete civic outcome (policy, accountability, mobilisation, remedy).",
            },
            {
                "key": "bearing_witness",
                "label": "Bearing witness",
                "description": "The journalism put something important on the record, even if outcomes are still unfolding.",
            },
            {
                "key": "both",
                "label": "Both",
                "description": "Clear documentation and a documented civic outcome.",
            },
            {
                "key": "unclear",
                "label": "Not sure yet",
                "description": "You are not sure yet — editors and AI will help classify.",
            },
        ],
        "relationships": [
            {"key": k, "label": {
                "reporter": "Reporter / author",
                "editor": "Editor",
                "outlet_staff": "Other newsroom staff",
                "reader": "Reader / member of the public",
                "subject_or_source": "Source or person featured",
                "other": "Other",
            }[k]}
            for k in RELATIONSHIPS
        ],
        "verification_checks": VERIFICATION_CHECKS,
        "editorial_seal_roles": list(EDITORIAL_SEAL_ROLES),
        "framework": {
            "name": "Impact Documentation Protocol",
            "version": "v1",
            "summary": "Separate what the journalism documented (bearing witness) from what changed afterward (impact), then verify with independent evidence and careful causality.",
        },
    }


class CreateSubmission(BaseModel):
    submitter_name: str = Field(min_length=1, max_length=200)
    submitter_email: EmailStr
    submitter_role: str = ""
    relationship_to_story: str = ""
    submitter_linkedin: str = ""
    submitter_twitter: str = ""
    outlet: str = Field(min_length=1, max_length=200)
    country: str = Field(min_length=1, max_length=100)
    story_title: str = Field(min_length=1, max_length=300)
    story_url: str = Field(min_length=1, max_length=2000)
    theme: str = ""
    published_label: str = ""
    author_name: str = ""
    author_linkedin: str = ""
    author_twitter: str = ""
    author_website: str = ""
    claimed_case_type: CaseType = "unclear"
    witness_summary: str = ""
    impact_summary: str = ""
    evidence_urls: list[str] = Field(default_factory=list, max_length=10)
    notes: str = ""

    @model_validator(mode="after")
    def _validate_claims(self):
        if not self.witness_summary and not self.impact_summary:
            raise ValueError("Describe what was documented, what changed, or both")
        if self.claimed_case_type in ("impact", "both") and not self.impact_summary:
            raise ValueError("Impact cases need a clear statement of what changed")
        if self.claimed_case_type in ("bearing_witness", "both") and not self.witness_summary:
            raise ValueError("Bearing-witness cases need a clear statement of what was documented")
        return self


@router.post("/submissions", status_code=201)
def create_submission(body: CreateSubmission):
    data = body.model_dump()
    public_id = str(uuid.uuid4())
    with get_db() as conn:
        cur = conn.execute(
            """
            INSERT INTO submissions (
              uuid, submitter_name, submitter_email, submitter_role, relationship_to_story,
              submitter_linkedin, submitter_twitter,
              outlet, country, story_title, story_url, theme, published_label,
              author_name, author_linkedin, author_twitter, author_website,
              claimed_case_type, witness_summary, impact_summary, evidence_urls, notes,
              ai_status, research_status, research_stage
            ) VALUES (
              ?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?, 'pending', 'queued', 'queued'
            )
            """,
            (
                public_id,
                data["submitter_name"],
                str(data["submitter_email"]),
                data["submitter_role"],
                data["relationship_to_story"],
                data["submitter_linkedin"],
                data["submitter_twitter"],
                data["outlet"],
                data["country"],
                data["story_title"],
                data["story_url"],
                data["theme"],
                data["published_label"],
                data["author_name"],
                data["author_linkedin"],
                data["author_twitter"],
                data["author_website"],
                data["claimed_case_type"],
                data["witness_summary"],
                data["impact_summary"],
                json.dumps(data["evidence_urls"]),
                data["notes"],
            ),
        )
        sid = int(cur.lastrowid)

    notify_submission_received(
        {
            "id": public_id,
            "submitter_name": data["submitter_name"],
            "submitter_email": str(data["submitter_email"]),
            "outlet": data["outlet"],
            "country": data["country"],
            "story_title": data["story_title"],
            "claimed_case_type": data["claimed_case_type"],
        }
    )

    # Quick first-pass AI on form fields; research pipeline re-briefs with artifacts (Stage 4).
    threading.Thread(target=analyze_submission, args=(sid,), daemon=True).start()
    enqueue_research(sid)
    return {
        "ok": True,
        "id": public_id,
        "uuid": public_id,
        "ai_status": "pending",
        "research_status": "queued",
        "research_stage": "queued",
    }


def _load_submission(sid: int) -> dict[str, Any]:
    with get_db() as conn:
        row = row_to_dict(conn.execute(f"{SUBMISSION_SELECT} WHERE s.id = ?", (sid,)).fetchone())
        if not row:
            raise HttpError(404, "Submission not found")
        notes = rows_to_dicts(
            conn.execute(
                """
                SELECT n.id, n.submission_id, n.user_id, u.name AS user_name, n.body, n.created_at
                FROM submission_notes n JOIN users u ON u.id = n.user_id
                WHERE n.submission_id = ? ORDER BY n.created_at ASC, n.id ASC
                """,
                (sid,),
            ).fetchall()
        )
        artifacts = rows_to_dicts(
            conn.execute(
                """
                SELECT id, submission_id, job_id, kind, url, title, excerpt, source_label,
                       published_label, meta_json, status, created_at
                FROM research_artifacts
                WHERE submission_id = ?
                ORDER BY id ASC
                """,
                (sid,),
            ).fetchall()
        )
        for a in artifacts:
            a["meta"] = parse_json_field(a.pop("meta_json", "{}"), {})
        jobs = rows_to_dicts(
            conn.execute(
                """
                SELECT id, submission_id, stage, status, error, started_at, finished_at, created_at
                FROM research_jobs
                WHERE submission_id = ?
                ORDER BY id ASC
                """,
                (sid,),
            ).fetchall()
        )
    return {
        "submission": shape_submission(row),
        "notes": notes,
        "research_artifacts": artifacts,
        "research_jobs": jobs,
        "verification_checks": VERIFICATION_CHECKS,
        "case_types": list(CASE_TYPES),
        "editorial_seal_roles": list(EDITORIAL_SEAL_ROLES),
    }


desk = [Depends(require_auth), Depends(require_page("submissions"))]


@router.get("/desk/submissions", dependencies=desk)
def desk_list(
    user: Annotated[dict, Depends(require_auth)],
    status: str | None = None,
    q: str | None = None,
    assigned_to: str | None = None,
    theme: str | None = None,
    case_type: CaseType | None = None,
    sort: str | None = Query(default=None, pattern="^(newest|oldest)$"),
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=50, ge=1, le=200),
):
    where: list[str] = []
    params: list[Any] = []
    if status and not status.lower() == "all":
        statuses = [s.strip() for s in status.split(",")]
        for s in statuses:
            if s not in SUBMISSION_STATUSES:
                raise HttpError(400, "Validation failed", {"status": f'Unknown status "{s}"'})
        where.append(f"s.status IN ({','.join('?' for _ in statuses)})")
        params.extend(statuses)
    if assigned_to == "unassigned":
        where.append("s.assigned_to IS NULL")
    elif assigned_to == "me":
        where.append("s.assigned_to = ?")
        params.append(user["id"])
    elif assigned_to:
        where.append("s.assigned_to = ?")
        params.append(int(assigned_to))
    if theme:
        where.append("s.theme = ?")
        params.append(theme)
    if case_type:
        where.append(
            "(COALESCE(s.editor_case_type, s.claimed_case_type, json_extract(s.ai_analysis, '$.case_type')) = ?)"
        )
        params.append(case_type)
    if q:
        like = f"%{escape_like(q)}%"
        where.append(
            "(s.story_title LIKE ? ESCAPE '\\' OR s.outlet LIKE ? ESCAPE '\\' OR s.country LIKE ? ESCAPE '\\' OR s.author_name LIKE ? ESCAPE '\\')"
        )
        params.extend([like, like, like, like])

    where_sql = f"WHERE {' AND '.join(where)}" if where else ""
    order = "ASC" if sort == "oldest" else "DESC"
    with get_db() as conn:
        total = conn.execute(f"SELECT COUNT(*) AS c FROM submissions s {where_sql}", params).fetchone()["c"]
        rows = rows_to_dicts(
            conn.execute(
                f"{SUBMISSION_SELECT} {where_sql} ORDER BY s.created_at {order}, s.id {order} LIMIT ? OFFSET ?",
                [*params, limit, (page - 1) * limit],
            ).fetchall()
        )
    return {
        "total": total,
        "page": page,
        "limit": limit,
        "submissions": [shape_submission(r) for r in rows],
    }


@router.get("/desk/users")
def desk_users(_: Annotated[dict, Depends(require_auth)]):
    with get_db() as conn:
        users = rows_to_dicts(
            conn.execute(
                """
                SELECT id, name, email, role FROM users
                WHERE role IN ('admin','editor') AND active = 1
                ORDER BY name
                """
            ).fetchall()
        )
    return {"users": users}


@router.get("/desk/submissions/{submission_id}", dependencies=desk)
def desk_get(submission_id: str):
    return _load_submission(resolve_submission_pk(submission_id))


# Workflow fields: admin + editor. Content fields: admin only (revise nomination).
WORKFLOW_PATCH_FIELDS = frozenset({"status", "assigned_to", "editor_case_type", "verification_checklist"})
CONTENT_PATCH_FIELDS = frozenset(
    {
        "submitter_name",
        "submitter_email",
        "submitter_role",
        "relationship_to_story",
        "submitter_linkedin",
        "submitter_twitter",
        "outlet",
        "country",
        "story_title",
        "story_url",
        "theme",
        "published_label",
        "author_name",
        "author_linkedin",
        "author_twitter",
        "author_website",
        "claimed_case_type",
        "witness_summary",
        "impact_summary",
        "evidence_urls",
        "notes",
    }
)
CONTENT_FIELD_LABELS = {
    "submitter_name": "nominator name",
    "submitter_email": "nominator email",
    "submitter_role": "nominator role",
    "relationship_to_story": "relationship",
    "submitter_linkedin": "nominator LinkedIn",
    "submitter_twitter": "nominator X",
    "outlet": "outlet",
    "country": "country",
    "story_title": "story title",
    "story_url": "story URL",
    "theme": "theme",
    "published_label": "published label",
    "author_name": "author name",
    "author_linkedin": "author LinkedIn",
    "author_twitter": "author X",
    "author_website": "author website",
    "claimed_case_type": "claimed case type",
    "witness_summary": "bearing-witness claim",
    "impact_summary": "impact claim",
    "evidence_urls": "evidence URLs",
    "notes": "submitter notes",
}


class PatchSubmission(BaseModel):
    model_config = {"extra": "forbid"}
    status: str | None = None
    assigned_to: int | None = None
    editor_case_type: CaseType | None = None
    verification_checklist: dict[str, bool] | None = None
    # Admin-only nomination content
    submitter_name: str | None = Field(default=None, min_length=1, max_length=200)
    submitter_email: EmailStr | None = None
    submitter_role: str | None = Field(default=None, max_length=200)
    relationship_to_story: str | None = Field(default=None, max_length=100)
    submitter_linkedin: str | None = Field(default=None, max_length=500)
    submitter_twitter: str | None = Field(default=None, max_length=500)
    outlet: str | None = Field(default=None, min_length=1, max_length=200)
    country: str | None = Field(default=None, min_length=1, max_length=100)
    story_title: str | None = Field(default=None, min_length=1, max_length=300)
    story_url: str | None = Field(default=None, min_length=1, max_length=2000)
    theme: str | None = Field(default=None, max_length=200)
    published_label: str | None = Field(default=None, max_length=200)
    author_name: str | None = Field(default=None, max_length=200)
    author_linkedin: str | None = Field(default=None, max_length=500)
    author_twitter: str | None = Field(default=None, max_length=500)
    author_website: str | None = Field(default=None, max_length=500)
    claimed_case_type: CaseType | None = None
    witness_summary: str | None = Field(default=None, max_length=8000)
    impact_summary: str | None = Field(default=None, max_length=8000)
    evidence_urls: list[str] | None = Field(default=None, max_length=10)
    notes: str | None = Field(default=None, max_length=8000)

    @field_validator("evidence_urls")
    @classmethod
    def _clean_evidence(cls, value: list[str] | None) -> list[str] | None:
        if value is None:
            return None
        return [u.strip() for u in value if isinstance(u, str) and u.strip()][:10]


@router.patch("/desk/submissions/{submission_id}", dependencies=desk)
def desk_patch(
    submission_id: str,
    body: PatchSubmission,
    user: Annotated[dict, Depends(require_roles("admin", "editor"))],
):
    patch = body.model_dump(exclude_unset=True)
    if not patch:
        raise HttpError(400, "No changes provided")

    content_keys = [k for k in patch if k in CONTENT_PATCH_FIELDS]
    unknown = [k for k in patch if k not in CONTENT_PATCH_FIELDS and k not in WORKFLOW_PATCH_FIELDS]
    if unknown:
        raise HttpError(400, f"Unknown fields: {', '.join(unknown)}")
    if content_keys and user["role"] != "admin":
        raise HttpError(403, "Only admins can revise nomination fields")

    sid = resolve_submission_pk(submission_id)
    status_changed_to: str | None = None
    notify_row: dict[str, Any] | None = None
    with get_db() as conn:
        existing = row_to_dict(
            conn.execute("SELECT * FROM submissions WHERE id = ?", (sid,)).fetchone()
        )
        if not existing:
            raise HttpError(404, "Submission not found")
        if "assigned_to" in patch and patch["assigned_to"]:
            ok = conn.execute(
                "SELECT id FROM users WHERE id = ? AND role IN ('admin','editor') AND active = 1",
                (patch["assigned_to"],),
            ).fetchone()
            if not ok:
                raise HttpError(
                    400,
                    "Validation failed",
                    {"assigned_to": "Assignee must be an active admin or editor"},
                )
        if "relationship_to_story" in patch and patch["relationship_to_story"]:
            if patch["relationship_to_story"] not in RELATIONSHIPS:
                raise HttpError(
                    400,
                    "Validation failed",
                    {"relationship_to_story": "Invalid relationship"},
                )
        if "claimed_case_type" in patch and patch["claimed_case_type"] not in CASE_TYPES:
            raise HttpError(400, "Validation failed", {"claimed_case_type": "Invalid case type"})

        sets = []
        values: list[Any] = []
        if "status" in patch:
            if patch["status"] not in SUBMISSION_STATUSES:
                raise HttpError(400, "Validation failed", {"status": "Invalid status"})
            sets.append("status = ?")
            values.append(patch["status"])
        if "assigned_to" in patch:
            sets.append("assigned_to = ?")
            values.append(patch["assigned_to"])
        if "editor_case_type" in patch:
            sets.append("editor_case_type = ?")
            values.append(patch["editor_case_type"])
        if "verification_checklist" in patch:
            prev = parse_json_field(existing["verification_checklist"], {})
            sets.append("verification_checklist = ?")
            values.append(json.dumps({**prev, **patch["verification_checklist"]}))
        for key in content_keys:
            sets.append(f"{key} = ?")
            val = patch[key]
            if key == "evidence_urls":
                val = json.dumps(val or [])
            values.append(val if val is not None else "")
        if not sets:
            raise HttpError(400, "No changes provided")
        values.append(sid)
        conn.execute(
            f"UPDATE submissions SET {', '.join(sets)}, updated_at = datetime('now') WHERE id = ?",
            values,
        )

        changes = []
        if "status" in patch and patch["status"] != existing["status"]:
            changes.append(f"Status changed from {existing['status']} to {patch['status']}")
            status_changed_to = patch["status"]
            notify_row = existing
        if "assigned_to" in patch:
            if patch["assigned_to"]:
                name = conn.execute(
                    "SELECT name FROM users WHERE id = ?", (patch["assigned_to"],)
                ).fetchone()["name"]
                changes.append(f"Assigned to {name}")
            else:
                changes.append("Unassigned")
        if "editor_case_type" in patch and patch["editor_case_type"] != existing["editor_case_type"]:
            changes.append(
                f"Editor classified as {patch['editor_case_type'].replace('_', ' ')}"
                if patch["editor_case_type"]
                else "Editor classification cleared"
            )
        revised = []
        for key in content_keys:
            old = existing.get(key)
            new = patch[key]
            if key == "evidence_urls":
                old = parse_json_field(old, [])
            if old != new:
                revised.append(CONTENT_FIELD_LABELS.get(key, key))
        if revised:
            changes.append("Admin revised " + ", ".join(revised))
        if changes:
            conn.execute(
                "INSERT INTO submission_notes (submission_id, user_id, body) VALUES (?, ?, ?)",
                (sid, user["id"], ". ".join(changes) + "."),
            )

    if status_changed_to and notify_row:
        notify_submission_status(notify_row, status_changed_to)

    return _load_submission(sid)


class NoteBody(BaseModel):
    body: str = Field(min_length=1, max_length=5000)


@router.post("/desk/submissions/{submission_id}/notes", status_code=201, dependencies=desk)
def add_note(submission_id: str, body: NoteBody, user: Annotated[dict, Depends(require_auth)]):
    sid = resolve_submission_pk(submission_id)
    with get_db() as conn:
        cur = conn.execute(
            "INSERT INTO submission_notes (submission_id, user_id, body) VALUES (?, ?, ?)",
            (sid, user["id"], body.body),
        )
        conn.execute(
            "UPDATE submissions SET updated_at = datetime('now') WHERE id = ?", (sid,)
        )
        note = row_to_dict(
            conn.execute(
                """
                SELECT n.id, n.submission_id, n.user_id, u.name AS user_name, n.body, n.created_at
                FROM submission_notes n JOIN users u ON u.id = n.user_id WHERE n.id = ?
                """,
                (cur.lastrowid,),
            ).fetchone()
        )
    return {"note": note}


@router.post("/desk/submissions/{submission_id}/analyze", dependencies=desk)
def reanalyze(submission_id: str, user: Annotated[dict, Depends(require_roles("admin", "editor"))]):
    sid = resolve_submission_pk(submission_id)
    with get_db() as conn:
        conn.execute(
            "UPDATE submissions SET ai_status = 'pending', updated_at = datetime('now') WHERE id = ?",
            (sid,),
        )
    analyze_submission(sid)
    with get_db() as conn:
        conn.execute(
            "INSERT INTO submission_notes (submission_id, user_id, body) VALUES (?, ?, ?)",
            (sid, user["id"], "Re-ran AI impact documentation analysis."),
        )
    return _load_submission(sid)


class SealBody(BaseModel):
    seal_reviewer_name: str = Field(min_length=1, max_length=200)
    seal_reviewer_role: Literal[
        "Head of Editorial & Curation",
        "Research & Verification Manager",
        "Editorial Board Reviewer",
    ]
    seal_auth_note: str = Field(min_length=1, max_length=5000)


@router.post("/desk/submissions/{submission_id}/seal", dependencies=desk)
def seal(submission_id: str, body: SealBody, user: Annotated[dict, Depends(require_roles("admin", "editor"))]):
    sid = resolve_submission_pk(submission_id)
    prev_status: str | None = None
    next_status: str | None = None
    notify_row: dict[str, Any] | None = None
    with get_db() as conn:
        existing = row_to_dict(
            conn.execute(
                """
                SELECT id, sealed_at, status, submitter_name, submitter_email, story_title
                FROM submissions WHERE id = ?
                """,
                (sid,),
            ).fetchone()
        )
        if not existing:
            raise HttpError(404, "Submission not found")
        if existing["sealed_at"]:
            raise HttpError(409, "This submission is already sealed")
        prev_status = existing["status"]
        next_status = "rejected" if existing["status"] == "rejected" else "accepted"
        notify_row = existing
        conn.execute(
            """
            UPDATE submissions SET
              seal_reviewer_name = ?, seal_reviewer_role = ?, seal_auth_note = ?,
              sealed_at = datetime('now'), sealed_by = ?, status = ?,
              updated_at = datetime('now')
            WHERE id = ?
            """,
            (
                body.seal_reviewer_name,
                body.seal_reviewer_role,
                body.seal_auth_note,
                user["id"],
                next_status,
                sid,
            ),
        )
        conn.execute(
            "INSERT INTO submission_notes (submission_id, user_id, body) VALUES (?, ?, ?)",
            (
                sid,
                user["id"],
                f"Editorial verification sealed by {body.seal_reviewer_name} ({body.seal_reviewer_role}).",
            ),
        )

    if notify_row and next_status and next_status != prev_status:
        notify_submission_status(notify_row, next_status)

    return _load_submission(sid)


@router.post("/desk/submissions/{submission_id}/research", dependencies=desk)
def rerun_research(
    submission_id: str, user: Annotated[dict, Depends(require_roles("admin", "editor"))]
):
    sid = resolve_submission_pk(submission_id)
    with get_db() as conn:
        conn.execute("DELETE FROM research_artifacts WHERE submission_id = ?", (sid,))
        conn.execute("DELETE FROM research_jobs WHERE submission_id = ?", (sid,))
        conn.execute(
            "INSERT INTO submission_notes (submission_id, user_id, body) VALUES (?, ?, ?)",
            (sid, user["id"], "Re-ran research pipeline (links → mentions → people → distillation → briefing)."),
        )
    enqueue_research(sid)
    return _load_submission(sid)


@router.post("/desk/submissions/{submission_id}/distillation", dependencies=desk)
def start_distillation(
    submission_id: str,
    user: Annotated[dict, Depends(require_roles("admin", "editor"))],
):
    """Peel the original article without re-running the rest of research."""
    sid = resolve_submission_pk(submission_id)
    with get_db() as conn:
        row = conn.execute("SELECT research_status FROM submissions WHERE id = ?", (sid,)).fetchone()
        if row and row["research_status"] == "running":
            raise HttpError(409, "Research is already running on this submission")
        conn.execute(
            "INSERT INTO submission_notes (submission_id, user_id, body) VALUES (?, ?, ?)",
            (sid, user["id"], "Ran article distillation."),
        )
    enqueue_distillation(sid)
    return _load_submission(sid)


class DistillationChallenge(BaseModel):
    note: str = Field(min_length=3, max_length=2000)


class QuestionsEmail(BaseModel):
    to: EmailStr
    subject: str = Field(min_length=3, max_length=180)
    body: str = Field(min_length=10, max_length=8000)


@router.post("/desk/submissions/{submission_id}/distillation/challenge", dependencies=desk)
def challenge_distillation(
    submission_id: str,
    body: DistillationChallenge,
    user: Annotated[dict, Depends(require_roles("admin", "editor"))],
):
    """Re-run only the residue prompt with an editor's challenge."""
    from app.services.distillation import rerun_residue

    sid = resolve_submission_pk(submission_id)
    try:
        rerun_residue(sid, editor_note=body.note, user_id=int(user["id"]))
    except LookupError:
        raise HttpError(404, "Submission not found") from None
    except Exception as err:
        raise HttpError(502, f"Could not revise the residue: {err}") from err
    return _load_submission(sid)


def _editor_questions(row: dict[str, Any]) -> list[str]:
    raw = row.get("ai_analysis")
    if isinstance(raw, str):
        try:
            raw = json.loads(raw)
        except json.JSONDecodeError:
            raw = None
    if not isinstance(raw, dict):
        return []
    questions = raw.get("questions_for_editor") or []
    if not isinstance(questions, list):
        return []
    return [str(item).strip() for item in questions if str(item).strip()]


@router.post("/desk/submissions/{submission_id}/questions-email/draft", dependencies=desk)
def draft_questions_email_route(
    submission_id: str,
    user: Annotated[dict, Depends(require_roles("admin", "editor"))],
):
    """Draft an email that asks the nominee the open editor questions."""
    del user
    from app.services.nominee_email import draft_questions_email

    sid = resolve_submission_pk(submission_id)
    with get_db() as conn:
        row = row_to_dict(conn.execute("SELECT * FROM submissions WHERE id = ?", (sid,)).fetchone())
    if not row:
        raise HttpError(404, "Submission not found")
    questions = _editor_questions(row)
    if not questions:
        raise HttpError(400, "There are no questions to send")
    return draft_questions_email(row, questions)


@router.post("/desk/submissions/{submission_id}/questions-email", dependencies=desk)
def send_questions_email_route(
    submission_id: str,
    body: QuestionsEmail,
    user: Annotated[dict, Depends(require_roles("admin", "editor"))],
):
    """Send the edited questions email to the nominee."""
    from app.services.nominee_email import send_questions_email

    sid = resolve_submission_pk(submission_id)
    try:
        send_questions_email(to_email=str(body.to), subject=body.subject.strip(), body=body.body.strip())
    except RuntimeError as err:
        raise HttpError(502, str(err)) from err
    with get_db() as conn:
        conn.execute(
            "INSERT INTO submission_notes (submission_id, user_id, body) VALUES (?, ?, ?)",
            (sid, user["id"], f"Emailed editor questions to {body.to}."),
        )
    return _load_submission(sid)


@router.post("/desk/submissions/{submission_id}/draft-story", dependencies=desk)
def draft_story(
    submission_id: str,
    user: Annotated[dict, Depends(require_roles("admin", "editor"))],
):
    """LLM: turn a verified nomination into a draft public Story (not published)."""
    from app.routers.stories import to_detail
    from app.services.story_draft import draft_story_from_submission

    sid = resolve_submission_pk(submission_id)
    with get_db() as conn:
        row = row_to_dict(conn.execute("SELECT * FROM submissions WHERE id = ?", (sid,)).fetchone())
        linked = None
        if row and row.get("draft_story_id"):
            linked = row_to_dict(
                conn.execute(
                    "SELECT * FROM stories WHERE id = ?", (row["draft_story_id"],)
                ).fetchone()
            )
            # Deactivated stories free the nomination for a fresh draft.
            if linked and not linked.get("active", 1):
                conn.execute(
                    "UPDATE submissions SET draft_story_id = NULL, updated_at = datetime('now') WHERE id = ?",
                    (sid,),
                )
                linked = None
                row["draft_story_id"] = None
    if not row:
        raise HttpError(404, "Submission not found")
    if linked and linked.get("active", 1):
        # Reuse the existing linked story (draft or published) instead of minting another.
        detail = _load_submission(sid)
        return {
            "story": to_detail(linked),
            "submission": detail["submission"],
            "notes": detail["notes"],
            "reused": True,
        }
    if row.get("status") != "accepted":
        raise HttpError(
            400,
            "Set status to Accepted before drafting a public story",
        )
    try:
        result = draft_story_from_submission(sid, user_id=int(user["id"]))
    except RuntimeError as err:
        raise HttpError(503, str(err)) from err
    except LookupError as err:
        raise HttpError(404, str(err)) from err
    except Exception as err:
        print("[story_draft] failed", sid, err)
        raise HttpError(500, f"Could not draft story: {err}") from err

    detail = _load_submission(sid)
    return {
        "story": to_detail(result["story"]),
        "submission": detail["submission"],
        "notes": detail["notes"],
        "reused": False,
    }
