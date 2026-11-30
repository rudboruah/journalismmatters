from __future__ import annotations

import json
import re
from typing import Annotated, Any

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel, Field, field_validator

from app.core.constants import slugify
from app.core.deps import require_auth, require_page, require_roles
from app.core.errors import HttpError
from app.db.database import get_db, row_to_dict, rows_to_dicts
from app.services.story_images import delete_story_image_file, save_story_image_from_data_url

router = APIRouter(tags=["stories"])

IMPACT_KEYWORDS = {
    "policy or law change": ["policy", "law", "legislat", "reform"],
    "official investigation": ["investigation", "inquiry"],
    "resignation or accountability": ["resignation", "resign", "accountab", "ousted"],
    "civic mobilisation": ["mobilisation", "mobilization"],
    "clean-up or remedy": ["clean-up", "cleanup", "remedy"],
}


def escape_like(s: str) -> str:
    return re.sub(r"[\\%_]", lambda m: f"\\{m.group(0)}", s)


def parse_json(value: str | None, fallback):
    try:
        return json.loads(value or "")
    except Exception:
        return fallback


def to_summary(row: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": row["id"],
        "slug": row["slug"],
        "title": row["title"],
        "lede": row["lede"],
        "theme": row["theme"],
        "country": row["country"],
        "region": row["region"],
        "year_label": row["year_label"],
        "outlet": row["outlet"],
        "outlet_type": row["outlet_type"],
        "impact_type": row["impact_type"],
        "impact_summary": row["impact_summary"],
        "hero_image": row["hero_image"],
        "hero_alt": row["hero_alt"],
        "featured": bool(row["featured"]),
        "status": row["status"],
        "active": bool(row.get("active", 1)),
        "lat": row["lat"],
        "lng": row["lng"],
        "updated_at": row["updated_at"],
    }


def to_detail(row: dict[str, Any]) -> dict[str, Any]:
    return {
        **to_summary(row),
        "published_label": row["published_label"],
        "method": row["method"],
        "byline": row["byline"],
        "hero_caption": row["hero_caption"],
        "bearing_witness": parse_json(row["bearing_witness"], []),
        "what_changed": parse_json(row["what_changed"], []),
        "what_changed_note": row["what_changed_note"],
        "why_it_mattered": parse_json(row["why_it_mattered"], []),
        "quote_text": row["quote_text"],
        "quote_attribution": row["quote_attribution"],
        "newsroom_today": row["newsroom_today"],
        "original_url": row["original_url"],
        "secondary_link_label": row["secondary_link_label"],
        "secondary_link_url": row["secondary_link_url"],
        "support_label": row["support_label"],
        "support_url": row["support_url"],
        "created_at": row["created_at"],
        "facts": [
            {"label": "Outlet", "value": row["outlet"]},
            {"label": "Country", "value": row["country"]},
            {"label": "Published", "value": row["published_label"]},
            {"label": "Type of outlet", "value": row["outlet_type"]},
            {"label": "Theme", "value": row["theme"]},
            {"label": "Method", "value": row["method"]},
            {"label": "Impact type", "value": row["impact_type"]},
        ],
    }


def _is_all(v: str | None) -> bool:
    return not v or v.lower().startswith("all")


@router.get("/stories")
def list_stories(
    theme: str | None = None,
    region: str | None = None,
    q: str | None = None,
    newsroom: str | None = None,
    impact: str | None = None,
    featured: str | None = None,
    sort: str | None = Query(default=None, pattern="^(recent|oldest|country)$"),
):
    where = ["status = 'published'", "COALESCE(active, 1) = 1"]
    params: list[Any] = []
    if not _is_all(theme):
        where.append("(theme = ? COLLATE NOCASE OR lower(replace(theme, ' ', '-')) = lower(?))")
        params.extend([theme, theme])
    if not _is_all(region):
        where.append("region = ? COLLATE NOCASE")
        params.append(region)
    if q:
        like = f"%{escape_like(q)}%"
        where.append(
            "(title LIKE ? ESCAPE '\\' OR lede LIKE ? ESCAPE '\\' OR outlet LIKE ? ESCAPE '\\' OR country LIKE ? ESCAPE '\\' OR impact_summary LIKE ? ESCAPE '\\')"
        )
        params.extend([like] * 5)
    if not _is_all(newsroom):
        where.append("outlet_type LIKE ? ESCAPE '\\'")
        params.append(f"%{escape_like(newsroom)}%")
    if not _is_all(impact):
        key = impact.lower()
        keywords = IMPACT_KEYWORDS.get(key, [key])
        where.append(
            "("
            + " OR ".join(
                "(impact_type LIKE ? ESCAPE '\\' OR impact_summary LIKE ? ESCAPE '\\')" for _ in keywords
            )
            + ")"
        )
        for k in keywords:
            params.extend([f"%{escape_like(k)}%", f"%{escape_like(k)}%"])
    if featured in ("1", "true"):
        where.append("featured = 1")

    order_by = (
        "CAST(substr(year_label, 1, 4) AS INTEGER) ASC, id ASC"
        if sort == "oldest"
        else "country COLLATE NOCASE ASC, title ASC"
        if sort == "country"
        else "CAST(substr(year_label, 1, 4) AS INTEGER) DESC, id DESC"
    )
    with get_db() as conn:
        rows = rows_to_dicts(
            conn.execute(
                f"SELECT * FROM stories WHERE {' AND '.join(where)} ORDER BY {order_by}",
                params,
            ).fetchall()
        )
    return {"total": len(rows), "stories": [to_summary(r) for r in rows]}


@router.get("/stories/{slug}")
def get_story(slug: str):
    with get_db() as conn:
        row = row_to_dict(
            conn.execute(
                """
                SELECT * FROM stories
                WHERE slug = ? AND status = 'published' AND COALESCE(active, 1) = 1
                """,
                (slug,),
            ).fetchone()
        )
        if not row:
            raise HttpError(404, "Story not found")
        related = rows_to_dicts(
            conn.execute(
                """
                SELECT * FROM stories
                WHERE status = 'published' AND COALESCE(active, 1) = 1 AND id != ?
                ORDER BY CAST(substr(year_label, 1, 4) AS INTEGER) DESC, id DESC LIMIT 3
                """,
                (row["id"],),
            ).fetchall()
        )
    return {"story": to_detail(row), "related": [to_summary(r) for r in related]}


@router.get("/themes")
def themes():
    with get_db() as conn:
        themes_rows = rows_to_dicts(
            conn.execute(
                """
                SELECT t.id, t.name, t.slug,
                       (SELECT COUNT(*) FROM stories s
                        WHERE s.theme = t.name AND s.status = 'published' AND COALESCE(s.active, 1) = 1
                       ) AS story_count
                FROM themes t ORDER BY t.id
                """
            ).fetchall()
        )
    return {"themes": themes_rows}


# Desk stories
desk_dep = [Depends(require_roles("admin", "editor")), Depends(require_page("stories"))]


@router.get("/desk/stories", dependencies=desk_dep)
def desk_list_stories(
    status: str | None = None,
    q: str | None = None,
    page: int = Query(default=1, ge=1),
    limit: int = Query(default=50, ge=1, le=200),
):
    where: list[str] = []
    params: list[Any] = []
    if status == "inactive":
        where.append("COALESCE(active, 1) = 0")
    elif status in ("published", "draft"):
        where.append("status = ?")
        where.append("COALESCE(active, 1) = 1")
        params.append(status)
    else:
        where.append("COALESCE(active, 1) = 1")
    if q:
        like = f"%{escape_like(q)}%"
        where.append(
            "(title LIKE ? ESCAPE '\\' OR slug LIKE ? ESCAPE '\\' OR outlet LIKE ? ESCAPE '\\' OR country LIKE ? ESCAPE '\\')"
        )
        params.extend([like, like, like, like])
    where_sql = f"WHERE {' AND '.join(where)}" if where else ""
    with get_db() as conn:
        total = conn.execute(f"SELECT COUNT(*) AS c FROM stories {where_sql}", params).fetchone()["c"]
        rows = rows_to_dicts(
            conn.execute(
                f"SELECT * FROM stories {where_sql} ORDER BY updated_at DESC, id DESC LIMIT ? OFFSET ?",
                [*params, limit, (page - 1) * limit],
            ).fetchall()
        )
    return {
        "total": total,
        "page": page,
        "limit": limit,
        "stories": [to_summary(r) for r in rows],
    }


@router.get("/desk/stories/{story_id}", dependencies=desk_dep)
def desk_get_story(story_id: int):
    with get_db() as conn:
        row = row_to_dict(conn.execute("SELECT * FROM stories WHERE id = ?", (story_id,)).fetchone())
    if not row:
        raise HttpError(404, "Story not found")
    return {"story": to_detail(row)}


class CreateStoryBody(BaseModel):
    title: str = Field(min_length=1)
    theme: str = Field(min_length=1)
    country: str = Field(min_length=1)
    region: str = Field(min_length=1)
    slug: str | None = None


@router.post("/desk/stories", status_code=201, dependencies=desk_dep)
def desk_create_story(body: CreateStoryBody):
    with get_db() as conn:
        if not conn.execute("SELECT 1 FROM themes WHERE name = ?", (body.theme,)).fetchone():
            raise HttpError(400, "Validation failed", {"theme": "Unknown theme"})
        base = slugify(body.slug or body.title) or "story"
        slug = base
        i = 2
        while conn.execute("SELECT 1 FROM stories WHERE slug = ?", (slug,)).fetchone():
            slug = f"{base}-{i}"
            i += 1
        cur = conn.execute(
            "INSERT INTO stories (slug, title, theme, country, region, status) VALUES (?, ?, ?, ?, ?, 'draft')",
            (slug, body.title, body.theme, body.country, body.region),
        )
        row = row_to_dict(conn.execute("SELECT * FROM stories WHERE id = ?", (cur.lastrowid,)).fetchone())
    return {"story": to_detail(row)}


class PatchStoryBody(BaseModel):
    model_config = {"extra": "forbid"}

    slug: str | None = None
    title: str | None = None
    lede: str | None = None
    theme: str | None = None
    country: str | None = None
    region: str | None = None
    year_label: str | None = None
    outlet: str | None = None
    outlet_type: str | None = None
    published_label: str | None = None
    method: str | None = None
    impact_type: str | None = None
    impact_summary: str | None = None
    byline: str | None = None
    hero_image: str | None = None
    hero_alt: str | None = None
    hero_caption: str | None = None
    # Admin-only: data-URL upload. Null clears a previously uploaded hero.
    hero_image_data_url: str | None = Field(default=None, max_length=3_500_000)
    bearing_witness: list[str] | None = None
    what_changed: list[dict[str, str]] | None = None
    what_changed_note: str | None = None
    why_it_mattered: list[str] | None = None
    quote_text: str | None = None
    quote_attribution: str | None = None
    newsroom_today: str | None = None
    original_url: str | None = None
    secondary_link_label: str | None = None
    secondary_link_url: str | None = None
    support_label: str | None = None
    support_url: str | None = None
    status: str | None = None
    featured: bool | int | None = None
    lat: float | None = None
    lng: float | None = None


JSON_FIELDS = {"bearing_witness", "what_changed", "why_it_mattered"}
IMAGE_FIELDS = {"hero_image", "hero_alt", "hero_caption", "hero_image_data_url"}


@router.patch("/desk/stories/{story_id}", dependencies=desk_dep)
def desk_patch_story(
    story_id: int,
    body: PatchStoryBody,
    user: Annotated[dict, Depends(require_auth)],
):
    raw = body.model_dump(exclude_unset=True)
    if not raw:
        raise HttpError(400, "No fields to update")
    if IMAGE_FIELDS & raw.keys() and user.get("role") != "admin":
        raise HttpError(403, "Only admins can change story images")

    patch = dict(raw)
    image_upload_set = "hero_image_data_url" in patch
    data_url = patch.pop("hero_image_data_url", None) if image_upload_set else None

    if "featured" in patch:
        patch["featured"] = 1 if patch["featured"] else 0

    with get_db() as conn:
        existing = row_to_dict(conn.execute("SELECT * FROM stories WHERE id = ?", (story_id,)).fetchone())
        if not existing:
            raise HttpError(404, "Story not found")
        if "theme" in patch and not conn.execute(
            "SELECT 1 FROM themes WHERE name = ?", (patch["theme"],)
        ).fetchone():
            raise HttpError(400, "Validation failed", {"theme": "Unknown theme"})
        if "slug" in patch:
            clash = conn.execute(
                "SELECT 1 FROM stories WHERE slug = ? AND id != ?", (patch["slug"], story_id)
            ).fetchone()
            if clash:
                raise HttpError(409, "Another story already uses that slug")

        if image_upload_set:
            old_url = existing.get("hero_image") or ""
            if data_url is None:
                delete_story_image_file(old_url)
                patch["hero_image"] = ""
            else:
                try:
                    saved = save_story_image_from_data_url(story_id, data_url)
                except ValueError as err:
                    raise HttpError(400, "Validation failed", {"hero_image_data_url": str(err)}) from err
                delete_story_image_file(old_url)
                patch["hero_image"] = saved

        if not patch:
            raise HttpError(400, "No fields to update")

        sets = []
        values: list[Any] = []
        for k, v in patch.items():
            sets.append(f"{k} = ?")
            values.append(json.dumps(v) if k in JSON_FIELDS else v)
        values.append(story_id)
        conn.execute(
            f"UPDATE stories SET {', '.join(sets)}, updated_at = datetime('now') WHERE id = ?",
            values,
        )
        row = row_to_dict(conn.execute("SELECT * FROM stories WHERE id = ?", (story_id,)).fetchone())
    return {"story": to_detail(row)}


@router.delete("/desk/stories/{story_id}", dependencies=desk_dep)
def desk_deactivate_story(story_id: int):
    """Soft-delete: deactivate the story, unpublish it, and free linked submissions for a new draft."""
    with get_db() as conn:
        row = row_to_dict(conn.execute("SELECT * FROM stories WHERE id = ?", (story_id,)).fetchone())
        if not row:
            raise HttpError(404, "Story not found")
        if not row.get("active", 1):
            return {"story": to_detail(row), "already_inactive": True}

        linked = rows_to_dicts(
            conn.execute(
                "SELECT id FROM submissions WHERE draft_story_id = ?",
                (story_id,),
            ).fetchall()
        )
        conn.execute(
            """
            UPDATE stories
            SET active = 0, status = 'draft', featured = 0, updated_at = datetime('now')
            WHERE id = ?
            """,
            (story_id,),
        )
        conn.execute(
            "UPDATE submissions SET draft_story_id = NULL, updated_at = datetime('now') WHERE draft_story_id = ?",
            (story_id,),
        )
        for sub in linked:
            conn.execute(
                "INSERT INTO submission_notes (submission_id, user_id, body) VALUES (?, NULL, ?)",
                (
                    sub["id"],
                    f"Public story #{story_id} deactivated. A new draft can be generated from this nomination.",
                ),
            )
        row = row_to_dict(conn.execute("SELECT * FROM stories WHERE id = ?", (story_id,)).fetchone())
    return {"story": to_detail(row), "already_inactive": False}
