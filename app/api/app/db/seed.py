from __future__ import annotations

from app.core.config import get_settings
from app.core.constants import DEFAULT_ROLE_PAGE_ACCESS, DESK_PAGES, USER_ROLES
from app.core.security import hash_password
from app.db.database import get_db, init_db

# Used only when creating the master admin on a blank users table.
_BOOTSTRAP_ADMIN_PASSWORD = "ChangeMeAdmin!"


def _count(conn, table: str) -> int:
    return int(conn.execute(f"SELECT COUNT(*) AS c FROM {table}").fetchone()["c"])


def _display_name_from_email(email: str) -> str:
    local = email.split("@", 1)[0]
    return local.replace(".", " ").replace("_", " ").replace("-", " ").title() or "Administrator"


def seed_users(conn) -> None:
    """Ensure the master admin from ADMIN_EMAIL exists. Never overwrite name/password."""
    settings = get_settings()
    email = (settings.admin_email or "").strip().lower()
    if not email:
        print("[seed] ADMIN_EMAIL not set; desk users are managed only in SQLite")
        return

    row = conn.execute(
        "SELECT id, role, active FROM users WHERE lower(email) = ?",
        (email,),
    ).fetchone()
    if row:
        if row["role"] != "admin" or not row["active"]:
            conn.execute(
                "UPDATE users SET role = 'admin', active = 1 WHERE id = ?",
                (row["id"],),
            )
            print(f"[seed] Restored master admin role for {email}")
        else:
            print(f"[seed] Master admin present: {email}")
        return

    name = _display_name_from_email(email)
    conn.execute(
        """
        INSERT INTO users (email, name, password_hash, role, active)
        VALUES (?, ?, ?, 'admin', 1)
        """,
        (email, name, hash_password(_BOOTSTRAP_ADMIN_PASSWORD)),
    )
    print(
        f"[seed] Created master admin {email} "
        f"(temporary password {_BOOTSTRAP_ADMIN_PASSWORD} — change it in Admin)"
    )


def seed_access_control(conn) -> None:
    upsert_page = """
      INSERT INTO desk_pages (key, label, path, description, sort_order)
      VALUES (:key, :label, :path, :description, :sort_order)
      ON CONFLICT(key) DO UPDATE SET
        label = excluded.label,
        path = excluded.path,
        description = excluded.description,
        sort_order = excluded.sort_order
    """
    for page in DESK_PAGES:
        conn.execute(upsert_page, page)

    if _count(conn, "role_page_access") > 0:
        return
    for role in USER_ROLES:
        for key in DEFAULT_ROLE_PAGE_ACCESS[role]:
            conn.execute(
                "INSERT INTO role_page_access (role, page_key) VALUES (?, ?)",
                (role, key),
            )
    print("[seed] Seeded default role → page access matrix")


def seed_all() -> None:
    init_db()
    with get_db() as conn:
        seed_users(conn)
        seed_access_control(conn)
        # Do not auto-insert demo nominations — desk data is curated in the live DB.
        if _count(conn, "stories") == 0:
            print(
                "[seed] No stories found. Copy app/backend/data/journalism-matters.db "
                "or run the legacy Express seed once, then restart the API."
            )
