from __future__ import annotations

from typing import Annotated, Literal

from fastapi import APIRouter, Depends
from pydantic import BaseModel, EmailStr, Field, model_validator

from app.core.config import get_settings
from app.core.constants import EDITORIAL_SEAL_ROLES
from app.core.deps import permissions_for_user, public_user, require_auth
from app.core.errors import HttpError
from app.core.security import create_access_token, hash_password, verify_password
from app.db.database import get_db, row_to_dict
from app.services.avatars import delete_avatar_file, save_avatar_from_data_url

router = APIRouter(tags=["auth"])

EditorialTitle = Literal[
    "Head of Editorial & Curation",
    "Research & Verification Manager",
    "Editorial Board Reviewer",
    "",
]


class LoginBody(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1)


class ProfilePatch(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=200)
    email: EmailStr | None = None
    password: str | None = Field(default=None, min_length=8, max_length=200)
    current_password: str | None = Field(default=None, min_length=1, max_length=200)
    editorial_title: EditorialTitle | None = None
    avatar_data_url: str | None = Field(default=None, max_length=1_600_000)

    @model_validator(mode="after")
    def _check(self):
        data = self.model_dump(exclude_unset=True)
        if not data:
            raise ValueError("No changes provided")
        if self.password and not self.current_password:
            raise ValueError("Current password is required to set a new password")
        return self


@router.post("/auth/login")
def login(body: LoginBody):
    with get_db() as conn:
        row = conn.execute(
            """
            SELECT id, email, name, role, active, avatar_url, editorial_title, password_hash
            FROM users WHERE email = ?
            """,
            (str(body.email),),
        ).fetchone()
        dummy = "$2a$10$CwTycUXWue0Thq9StjUM0uJ8.hIKpmRJ4n6kRgQ3y8f1b4pJqkN8e"
        ok = verify_password(body.password, row["password_hash"] if row else dummy)
        if not row or not ok:
            raise HttpError(401, "Incorrect email or password")
        if not row["active"]:
            raise HttpError(401, "Account is deactivated")
        user = dict(row)
        user.pop("password_hash", None)
        user["avatar_url"] = user.get("avatar_url") or ""
        user["editorial_title"] = user.get("editorial_title") or ""
    return {
        "token": create_access_token(user_id=user["id"], role=user["role"]),
        "user": public_user(user),
        "permissions": permissions_for_user(user),
    }


@router.get("/auth/me")
def me(user: Annotated[dict, Depends(require_auth)]):
    return {"user": public_user(user), "permissions": permissions_for_user(user)}


@router.patch("/auth/me")
def update_profile(body: ProfilePatch, user: Annotated[dict, Depends(require_auth)]):
    patch = body.model_dump(exclude_unset=True)
    uid = user["id"]
    with get_db() as conn:
        target = row_to_dict(
            conn.execute(
                "SELECT id, email, name, role, active, avatar_url, editorial_title, password_hash FROM users WHERE id = ?",
                (uid,),
            ).fetchone()
        )
        if not target:
            raise HttpError(404, "User not found")

        if patch.get("email") and str(patch["email"]).lower() != target["email"].lower():
            master = (get_settings().admin_email or "").strip().lower()
            if master and target["email"].lower() == master:
                raise HttpError(400, "The master admin email is fixed by ADMIN_EMAIL")
            clash = conn.execute(
                "SELECT id FROM users WHERE email = ? AND id != ?",
                (str(patch["email"]), uid),
            ).fetchone()
            if clash:
                raise HttpError(409, "A user with that email already exists")

        if patch.get("password"):
            if not verify_password(patch["current_password"], target["password_hash"]):
                raise HttpError(400, "Validation failed", {"current_password": "Current password is incorrect"})

        next_avatar = target["avatar_url"] or ""
        if "avatar_data_url" in patch:
            if patch["avatar_data_url"] is None:
                delete_avatar_file(target["avatar_url"])
                next_avatar = ""
            elif patch["avatar_data_url"]:
                try:
                    saved = save_avatar_from_data_url(uid, patch["avatar_data_url"])
                    delete_avatar_file(target["avatar_url"])
                    next_avatar = saved
                except ValueError as err:
                    raise HttpError(400, "Validation failed", {"avatar_data_url": str(err)}) from err

        next_name = patch.get("name") or target["name"]
        next_email = str(patch["email"]) if patch.get("email") else target["email"]
        next_title = (
            patch["editorial_title"]
            if "editorial_title" in patch
            else (target["editorial_title"] or "")
        )

        if patch.get("password"):
            conn.execute(
                """
                UPDATE users SET name=?, email=?, editorial_title=?, avatar_url=?, password_hash=?
                WHERE id=?
                """,
                (next_name, next_email, next_title, next_avatar, hash_password(patch["password"]), uid),
            )
        else:
            conn.execute(
                "UPDATE users SET name=?, email=?, editorial_title=?, avatar_url=? WHERE id=?",
                (next_name, next_email, next_title, next_avatar, uid),
            )
        updated = row_to_dict(
            conn.execute(
                "SELECT id, email, name, role, active, avatar_url, editorial_title FROM users WHERE id = ?",
                (uid,),
            ).fetchone()
        )
    return {"user": public_user(updated), "permissions": permissions_for_user(updated)}
