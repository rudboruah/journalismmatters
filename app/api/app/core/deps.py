from __future__ import annotations

from typing import Annotated, Any

from fastapi import Depends, Header

from app.core.constants import DEFAULT_ROLE_PAGE_ACCESS, DESK_PAGES
from app.core.errors import HttpError
from app.core.security import decode_token
from app.db.database import get_db, row_to_dict


def _load_user(user_id: int) -> dict[str, Any]:
    with get_db() as conn:
        row = conn.execute(
            """
            SELECT id, email, name, role, active, avatar_url, editorial_title
            FROM users WHERE id = ?
            """,
            (user_id,),
        ).fetchone()
    user = row_to_dict(row)
    if not user:
        raise HttpError(401, "Account no longer exists")
    if not user["active"]:
        raise HttpError(401, "Account is deactivated")
    user["avatar_url"] = user.get("avatar_url") or ""
    user["editorial_title"] = user.get("editorial_title") or ""
    return user


def pages_for_role(role: str) -> list[str]:
    if role == "admin":
        return [p["key"] for p in DESK_PAGES]
    with get_db() as conn:
        rows = conn.execute(
            "SELECT page_key FROM role_page_access WHERE role = ? ORDER BY page_key",
            (role,),
        ).fetchall()
    keys = [r["page_key"] for r in rows]
    return keys or list(DEFAULT_ROLE_PAGE_ACCESS.get(role, []))


def permissions_for_user(user: dict[str, Any]) -> dict[str, Any]:
    pages = pages_for_role(user["role"])
    page_set = set(pages)
    return {
        "pages": pages,
        "can_manage_users": user["role"] == "admin" and "admin" in page_set,
        "can_edit_submissions": user["role"] in ("admin", "editor"),
        # Nomination field revision (story/author/nominator text) — admin only
        "can_revise_submissions": user["role"] == "admin",
        "can_edit_stories": user["role"] in ("admin", "editor") and "stories" in page_set,
        # Hero image upload / replace — admin only
        "can_edit_story_images": user["role"] == "admin" and "stories" in page_set,
    }


def public_user(user: dict[str, Any]) -> dict[str, Any]:
    return {
        "id": user["id"],
        "email": user["email"],
        "name": user["name"],
        "role": user["role"],
        "active": bool(user["active"]),
        "avatar_url": user.get("avatar_url") or None,
        "editorial_title": user.get("editorial_title") or None,
    }


def get_current_user(authorization: Annotated[str | None, Header()] = None) -> dict[str, Any]:
    if not authorization or not authorization.startswith("Bearer "):
        raise HttpError(401, "Authentication required")
    token = authorization[7:].strip()
    try:
        payload = decode_token(token)
        user_id = int(payload["sub"])
    except Exception:
        raise HttpError(401, "Invalid or expired token") from None
    return _load_user(user_id)


def require_auth(user: Annotated[dict[str, Any], Depends(get_current_user)]) -> dict[str, Any]:
    return user


def require_roles(*roles: str):
    def _dep(user: Annotated[dict[str, Any], Depends(get_current_user)]) -> dict[str, Any]:
        if user["role"] not in roles:
            raise HttpError(403, "You do not have permission to do that")
        return user

    return _dep


def require_page(page: str):
    def _dep(user: Annotated[dict[str, Any], Depends(get_current_user)]) -> dict[str, Any]:
        if user["role"] != "admin":
            pages = pages_for_role(user["role"])
            if page not in pages:
                raise HttpError(403, "You do not have access to this page")
        return user

    return _dep
