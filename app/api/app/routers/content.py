from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel, EmailStr, Field

from app.core.constants import FUNDING_CATEGORIES, SUBMISSION_STATUSES
from app.core.deps import require_auth, require_page
from app.db.database import get_db, rows_to_dicts
from app.services.email_notifications import notify_newsletter_welcome

router = APIRouter(tags=["content"])


@router.get("/funding-models")
def funding_models():
    with get_db() as conn:
        models = rows_to_dicts(
            conn.execute("SELECT * FROM funding_models ORDER BY sort_order, id").fetchall()
        )
    grouped = {c: [] for c in FUNDING_CATEGORIES}
    for m in models:
        grouped.setdefault(m["category"], []).append(m)
    return {"categories": list(FUNDING_CATEGORIES), "models": models, "grouped": grouped}


@router.get("/videos")
def videos(theme: str | None = None):
    with get_db() as conn:
        if theme and not theme.lower().startswith("all"):
            rows = conn.execute(
                """
                SELECT * FROM videos
                WHERE status = 'published' AND theme = ? COLLATE NOCASE
                ORDER BY featured DESC, id
                """,
                (theme,),
            ).fetchall()
        else:
            rows = conn.execute(
                "SELECT * FROM videos WHERE status = 'published' ORDER BY featured DESC, id"
            ).fetchall()
    videos_list = [{**dict(v), "featured": bool(v["featured"])} for v in rows]
    return {
        "featured": next((v for v in videos_list if v["featured"]), None),
        "videos": [v for v in videos_list if not v["featured"]],
    }


@router.get("/board")
def board():
    with get_db() as conn:
        return {
            "board": rows_to_dicts(
                conn.execute("SELECT * FROM board_members ORDER BY sort_order, id").fetchall()
            )
        }


@router.get("/about")
def about():
    with get_db() as conn:
        return {
            "objects": rows_to_dicts(
                conn.execute("SELECT * FROM org_objects ORDER BY sort_order, id").fetchall()
            ),
            "board": rows_to_dicts(
                conn.execute("SELECT * FROM board_members ORDER BY sort_order, id").fetchall()
            ),
        }


@router.get("/why-it-matters")
def why_it_matters():
    with get_db() as conn:
        stats = rows_to_dicts(
            conn.execute("SELECT * FROM crisis_stats ORDER BY sort_order, id").fetchall()
        )
        roles = rows_to_dicts(
            conn.execute("SELECT * FROM journalism_roles ORDER BY sort_order, id").fetchall()
        )
    return {
        "stats": stats,
        "usStats": [s for s in stats if s["region"] == "us"],
        "euStats": [s for s in stats if s["region"] == "europe"],
        "roles": roles,
    }


class NewsletterBody(BaseModel):
    email: EmailStr = Field(max_length=254)


@router.post("/newsletter", status_code=201)
def newsletter(body: NewsletterBody):
    email = str(body.email).lower()
    with get_db() as conn:
        cur = conn.execute(
            "INSERT OR IGNORE INTO newsletter_subscribers (email) VALUES (?)",
            (email,),
        )
        is_new = cur.rowcount > 0
    if is_new:
        notify_newsletter_welcome(email)
    return {"ok": True}


def _count(conn, sql: str, *params) -> int:
    return int(conn.execute(sql, params).fetchone()["c"])


@router.get("/desk/stats")
def desk_stats(user: Annotated[dict, Depends(require_page("overview"))]):
    with get_db() as conn:
        by_status = {s: 0 for s in SUBMISSION_STATUSES}
        for row in conn.execute("SELECT status, COUNT(*) AS c FROM submissions GROUP BY status"):
            by_status[row["status"]] = row["c"]
        return {
            "submissions": {
                "total": _count(conn, "SELECT COUNT(*) AS c FROM submissions"),
                "by_status": by_status,
                "open": by_status["new"] + by_status["in_review"] + by_status["needs_info"],
                "new_last_7_days": _count(
                    conn,
                    "SELECT COUNT(*) AS c FROM submissions WHERE created_at >= datetime('now', '-7 days')",
                ),
                "unassigned": _count(
                    conn,
                    "SELECT COUNT(*) AS c FROM submissions WHERE assigned_to IS NULL AND status IN ('new','in_review','needs_info')",
                ),
                "assigned_to_me": _count(
                    conn,
                    "SELECT COUNT(*) AS c FROM submissions WHERE assigned_to = ? AND status IN ('new','in_review','needs_info')",
                    user["id"],
                ),
            },
            "stories": {
                "total": _count(conn, "SELECT COUNT(*) AS c FROM stories WHERE COALESCE(active, 1) = 1"),
                "published": _count(
                    conn,
                    "SELECT COUNT(*) AS c FROM stories WHERE status = 'published' AND COALESCE(active, 1) = 1",
                ),
                "draft": _count(
                    conn,
                    "SELECT COUNT(*) AS c FROM stories WHERE status = 'draft' AND COALESCE(active, 1) = 1",
                ),
            },
            "videos": _count(conn, "SELECT COUNT(*) AS c FROM videos WHERE status = 'published'"),
            "newsletter_subscribers": _count(conn, "SELECT COUNT(*) AS c FROM newsletter_subscribers"),
            "recent_submissions": rows_to_dicts(
                conn.execute(
                    """
                    SELECT s.id, s.uuid, s.story_title, s.outlet, s.country, s.status, s.created_at,
                           u.name AS assigned_to_name
                    FROM submissions s LEFT JOIN users u ON u.id = s.assigned_to
                    ORDER BY s.created_at DESC, s.id DESC LIMIT 5
                    """
                ).fetchall()
            ),
        }
