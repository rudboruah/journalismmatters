from __future__ import annotations

from typing import Annotated, Literal

from fastapi import APIRouter, Depends
from pydantic import BaseModel, EmailStr, Field, model_validator

from app.core.config import get_settings
from app.core.constants import (
    DEFAULT_ROLE_PAGE_ACCESS,
    DESK_PAGES,
    EDITORIAL_SEAL_ROLES,
    USER_ROLES,
)
from app.core.deps import get_current_user, pages_for_role, public_user, require_page, require_roles
from app.core.errors import HttpError
from app.core.security import hash_password
from app.db.database import get_db, row_to_dict, rows_to_dicts
from app.services.avatars import delete_avatar_file, save_avatar_from_data_url

router = APIRouter(tags=["admin"], dependencies=[Depends(require_roles("admin")), Depends(require_page("admin"))])


def is_master_admin_email(email: str | None) -> bool:
    master = (get_settings().admin_email or "").strip().lower()
    return bool(master) and (email or "").strip().lower() == master

EditorialTitle = Literal[
    "Head of Editorial & Curation",
    "Research & Verification Manager",
    "Editorial Board Reviewer",
    "",
]


def list_users():
    with get_db() as conn:
        rows = rows_to_dicts(
            conn.execute(
                """
                SELECT id, email, name, role, active, avatar_url, editorial_title, created_at
                FROM users
                ORDER BY
                  CASE role WHEN 'admin' THEN 0 WHEN 'editor' THEN 1 ELSE 2 END,
                  name COLLATE NOCASE
                """
            ).fetchall()
        )
    return [
        {
            "id": u["id"],
            "email": u["email"],
            "name": u["name"],
            "role": u["role"],
            "active": bool(u["active"]),
            "avatar_url": u["avatar_url"] or None,
            "editorial_title": u["editorial_title"] or None,
            "created_at": u["created_at"],
        }
        for u in rows
    ]


def access_matrix():
    return {
        "pages": [{**p} for p in DESK_PAGES],
        "roles": list(USER_ROLES),
        "editorial_seal_roles": list(EDITORIAL_SEAL_ROLES),
        "access": {
            "admin": pages_for_role("admin"),
            "editor": pages_for_role("editor"),
            "contributor": pages_for_role("contributor"),
        },
        "notes": {
            "admin": (
                "Admin is the master role and always has access to every desk page. "
                "Only admins can revise nomination fields (story, author, nominator)."
            ),
        },
        "capabilities": {
            "admin": [
                "All desk pages",
                "Manage users, access matrix & LLM prompts",
                "Revise nomination fields",
                "Review workflow (status, assign, checklist, seal)",
                "Run research & AI brief",
            ],
            "editor": [
                "Overview, submissions, stories (if granted)",
                "Review workflow (status, assign, checklist, seal)",
                "Run research & AI brief",
                "Cannot revise nomination fields",
            ],
            "contributor": [
                "Overview & submissions (if granted)",
                "View nominations and add notes",
                "Cannot change status, research, or fields",
            ],
        },
    }


@router.get("/desk/admin/users")
def admin_users():
    return {"users": list_users()}


class CreateUser(BaseModel):
    email: EmailStr
    name: str = Field(min_length=1, max_length=200)
    password: str = Field(min_length=8, max_length=200)
    role: Literal["admin", "editor", "contributor"]
    editorial_title: EditorialTitle = ""
    active: bool = True
    avatar_data_url: str | None = Field(default=None, max_length=1_600_000)


@router.post("/desk/admin/users", status_code=201)
def create_user(body: CreateUser):
    with get_db() as conn:
        if conn.execute("SELECT id FROM users WHERE email = ?", (str(body.email),)).fetchone():
            raise HttpError(409, "A user with that email already exists")
        cur = conn.execute(
            """
            INSERT INTO users (email, name, password_hash, role, active, editorial_title, avatar_url)
            VALUES (?, ?, ?, ?, ?, ?, '')
            """,
            (
                str(body.email),
                body.name,
                hash_password(body.password),
                body.role,
                1 if body.active else 0,
                body.editorial_title or "",
            ),
        )
        uid = int(cur.lastrowid)
        if body.avatar_data_url:
            try:
                url = save_avatar_from_data_url(uid, body.avatar_data_url)
                conn.execute("UPDATE users SET avatar_url = ? WHERE id = ?", (url, uid))
            except ValueError as err:
                conn.execute("DELETE FROM users WHERE id = ?", (uid,))
                raise HttpError(400, "Validation failed", {"avatar_data_url": str(err)}) from err
        user = row_to_dict(
            conn.execute(
                "SELECT id, email, name, role, active, avatar_url, editorial_title FROM users WHERE id = ?",
                (uid,),
            ).fetchone()
        )
    return {"user": public_user(user)}


class PatchUser(BaseModel):
    email: EmailStr | None = None
    name: str | None = Field(default=None, min_length=1, max_length=200)
    password: str | None = Field(default=None, min_length=8, max_length=200)
    role: Literal["admin", "editor", "contributor"] | None = None
    active: bool | None = None
    editorial_title: EditorialTitle | None = None
    avatar_data_url: str | None = Field(default=None, max_length=1_600_000)

    @model_validator(mode="after")
    def _nonempty(self):
        if not self.model_dump(exclude_unset=True):
            raise ValueError("No changes provided")
        return self


@router.patch("/desk/admin/users/{user_id}")
def patch_user(
    user_id: int,
    body: PatchUser,
    actor: Annotated[dict, Depends(require_roles("admin"))],
):
    patch = body.model_dump(exclude_unset=True)
    with get_db() as conn:
        target = row_to_dict(
            conn.execute(
                "SELECT id, email, name, role, active, avatar_url, editorial_title FROM users WHERE id = ?",
                (user_id,),
            ).fetchone()
        )
        if not target:
            raise HttpError(404, "User not found")

        master = is_master_admin_email(target["email"])

        if user_id == actor["id"]:
            if patch.get("role") and patch["role"] != "admin":
                raise HttpError(400, "You cannot change your own role away from admin")
            if patch.get("active") is False:
                raise HttpError(400, "You cannot deactivate your own account")

        if master:
            if patch.get("role") and patch["role"] != "admin":
                raise HttpError(400, "The master admin account cannot be demoted")
            if patch.get("active") is False:
                raise HttpError(400, "The master admin account cannot be deactivated")
            if patch.get("email") and str(patch["email"]).lower() != target["email"].lower():
                raise HttpError(400, "The master admin email is fixed by ADMIN_EMAIL")

        if target["role"] == "admin" and target["active"]:
            demoting = patch.get("role") and patch["role"] != "admin"
            deactivating = patch.get("active") is False
            if demoting or deactivating:
                c = conn.execute(
                    "SELECT COUNT(*) AS c FROM users WHERE role = 'admin' AND active = 1"
                ).fetchone()["c"]
                if c <= 1:
                    raise HttpError(400, "At least one active admin must remain")

        if patch.get("email") and str(patch["email"]).lower() != target["email"].lower():
            if conn.execute(
                "SELECT id FROM users WHERE email = ? AND id != ?",
                (str(patch["email"]), user_id),
            ).fetchone():
                raise HttpError(409, "A user with that email already exists")

        next_avatar = target["avatar_url"] or ""
        if "avatar_data_url" in patch:
            if patch["avatar_data_url"] is None:
                delete_avatar_file(target["avatar_url"])
                next_avatar = ""
            elif patch["avatar_data_url"]:
                try:
                    saved = save_avatar_from_data_url(user_id, patch["avatar_data_url"])
                    delete_avatar_file(target["avatar_url"])
                    next_avatar = saved
                except ValueError as err:
                    raise HttpError(400, "Validation failed", {"avatar_data_url": str(err)}) from err

        next_vals = {
            "email": str(patch["email"]) if "email" in patch else target["email"],
            "name": patch["name"] if "name" in patch else target["name"],
            "role": patch["role"] if "role" in patch else target["role"],
            "active": (1 if patch["active"] else 0) if "active" in patch else target["active"],
            "editorial_title": patch["editorial_title"]
            if "editorial_title" in patch
            else (target["editorial_title"] or ""),
            "avatar_url": next_avatar,
        }
        if "password" in patch:
            conn.execute(
                """
                UPDATE users SET email=?, name=?, role=?, active=?, editorial_title=?, avatar_url=?, password_hash=?
                WHERE id=?
                """,
                (
                    next_vals["email"],
                    next_vals["name"],
                    next_vals["role"],
                    next_vals["active"],
                    next_vals["editorial_title"],
                    next_vals["avatar_url"],
                    hash_password(patch["password"]),
                    user_id,
                ),
            )
        else:
            conn.execute(
                """
                UPDATE users SET email=?, name=?, role=?, active=?, editorial_title=?, avatar_url=?
                WHERE id=?
                """,
                (
                    next_vals["email"],
                    next_vals["name"],
                    next_vals["role"],
                    next_vals["active"],
                    next_vals["editorial_title"],
                    next_vals["avatar_url"],
                    user_id,
                ),
            )
        user = row_to_dict(
            conn.execute(
                "SELECT id, email, name, role, active, avatar_url, editorial_title FROM users WHERE id = ?",
                (user_id,),
            ).fetchone()
        )
    return {"user": public_user(user)}


@router.delete("/desk/admin/users/{user_id}")
def delete_user(user_id: int, actor: Annotated[dict, Depends(require_roles("admin"))]):
    with get_db() as conn:
        target = row_to_dict(
            conn.execute(
                "SELECT id, email, role, active, avatar_url FROM users WHERE id = ?",
                (user_id,),
            ).fetchone()
        )
        if not target:
            raise HttpError(404, "User not found")
        if user_id == actor["id"]:
            raise HttpError(400, "You cannot delete your own account")
        if is_master_admin_email(target.get("email")):
            raise HttpError(400, "The master admin account cannot be deleted")
        if target["role"] == "admin" and target["active"]:
            c = conn.execute(
                "SELECT COUNT(*) AS c FROM users WHERE role = 'admin' AND active = 1"
            ).fetchone()["c"]
            if c <= 1:
                raise HttpError(400, "At least one active admin must remain")
        delete_avatar_file(target["avatar_url"])
        conn.execute("DELETE FROM users WHERE id = ?", (user_id,))
    return {"ok": True}


@router.get("/desk/admin/access")
def get_access():
    return access_matrix()


class AccessBody(BaseModel):
    access: dict


@router.put("/desk/admin/access")
def put_access(body: AccessBody):
    valid = {p["key"] for p in DESK_PAGES}

    def normalize(keys: list, role: str) -> list[str]:
        unique = list(dict.fromkeys(keys))
        for key in unique:
            if key not in valid:
                raise HttpError(400, "Validation failed", {"access": f"Unknown page key: {key}"})
        if role != "admin" and "admin" in unique:
            raise HttpError(
                400,
                "Validation failed",
                {"access": "Only the admin role may be granted the Admin page"},
            )
        return unique

    editor_pages = normalize(body.access.get("editor") or [], "editor")
    contributor_pages = normalize(body.access.get("contributor") or [], "contributor")
    admin_pages = [p["key"] for p in DESK_PAGES]

    with get_db() as conn:
        for role in USER_ROLES:
            conn.execute("DELETE FROM role_page_access WHERE role = ?", (role,))
        for key in admin_pages:
            conn.execute("INSERT INTO role_page_access (role, page_key) VALUES ('admin', ?)", (key,))
        for key in editor_pages:
            conn.execute("INSERT INTO role_page_access (role, page_key) VALUES ('editor', ?)", (key,))
        for key in contributor_pages:
            conn.execute(
                "INSERT INTO role_page_access (role, page_key) VALUES ('contributor', ?)", (key,)
            )
    return access_matrix()


@router.post("/desk/admin/access/reset")
def reset_access():
    with get_db() as conn:
        conn.execute("DELETE FROM role_page_access")
        for role in USER_ROLES:
            for key in DEFAULT_ROLE_PAGE_ACCESS[role]:
                conn.execute(
                    "INSERT INTO role_page_access (role, page_key) VALUES (?, ?)",
                    (role, key),
                )
    return access_matrix()


@router.get("/desk/admin/meta")
def admin_meta():
    return {
        "roles": [
            {
                "key": role,
                "label": "Admin (master)" if role == "admin" else role.capitalize(),
                "master": role == "admin",
            }
            for role in USER_ROLES
        ],
        "editorial_seal_roles": list(EDITORIAL_SEAL_ROLES),
        "pages": DESK_PAGES,
    }


@router.get("/desk/admin/prompts")
def admin_list_prompts():
    from app.services.prompts import list_prompts

    return {"prompts": list_prompts()}


@router.get("/desk/admin/prompts/{prompt_key:path}")
def admin_get_prompt(prompt_key: str):
    from app.services.prompts import get_prompt

    try:
        return {"prompt": get_prompt(prompt_key)}
    except LookupError:
        raise HttpError(404, "Prompt not found") from None
    except ValueError as err:
        raise HttpError(400, str(err)) from err


class PromptBody(BaseModel):
    body: str = Field(min_length=1, max_length=200_000)


@router.put("/desk/admin/prompts/{prompt_key:path}")
def admin_save_prompt(
    prompt_key: str,
    body: PromptBody,
    user: Annotated[dict, Depends(get_current_user)],
):
    from app.services.prompts import save_prompt

    try:
        prompt = save_prompt(prompt_key, body.body, user_id=int(user["id"]))
    except LookupError:
        raise HttpError(404, "Prompt not found") from None
    except ValueError as err:
        raise HttpError(400, str(err)) from err
    return {"prompt": prompt}


@router.post("/desk/admin/prompts/{prompt_key:path}/reset")
def admin_reset_prompt(
    prompt_key: str,
    user: Annotated[dict, Depends(get_current_user)],
):
    from app.services.prompts import reset_prompt

    try:
        prompt = reset_prompt(prompt_key, user_id=int(user["id"]))
    except LookupError:
        raise HttpError(404, "Prompt not found") from None
    except (FileNotFoundError, ValueError) as err:
        raise HttpError(400, str(err)) from err
    return {"prompt": prompt}
