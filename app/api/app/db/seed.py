from __future__ import annotations

import json

from app.core.config import get_settings
from app.core.constants import DEFAULT_ROLE_PAGE_ACCESS, DESK_PAGES, USER_ROLES
from app.core.security import hash_password
from app.db.database import get_db, init_db

SAMPLE_STORY_URL = "https://www.propublica.org/article/connecticut-dmv-tow-companies-car-sales"


def _count(conn, table: str) -> int:
    return int(conn.execute(f"SELECT COUNT(*) AS c FROM {table}").fetchone()["c"])


def seed_users(conn) -> None:
    settings = get_settings()
    entries = [
        {
            "email": settings.admin_email,
            "name": settings.admin_name,
            "password": settings.admin_password,
            "role": "admin",
        },
        {
            "email": settings.editor_email,
            "name": settings.editor_name,
            "password": settings.editor_password,
            "role": "editor",
        },
        {
            "email": settings.contributor_email,
            "name": settings.contributor_name,
            "password": settings.contributor_password,
            "role": "contributor",
        },
    ]
    upsert = """
      INSERT INTO users (email, name, password_hash, role, active)
      VALUES (?, ?, ?, ?, 1)
      ON CONFLICT(email) DO UPDATE SET
        name = excluded.name,
        password_hash = excluded.password_hash,
        role = excluded.role,
        active = 1
    """
    for u in entries:
        if not u["email"] or not u["password"]:
            print(f"[seed] Skipping {u['role']}: email/password not set in .env")
            continue
        existed = conn.execute("SELECT id FROM users WHERE email = ?", (u["email"],)).fetchone()
        conn.execute(upsert, (u["email"], u["name"], hash_password(u["password"]), u["role"]))
        print(f"[seed] {'Updated' if existed else 'Created'} {u['role']} user {u['email']}")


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


def seed_sample_submission(conn) -> None:
    """Insert the CT Mirror / ProPublica 'On the Hook' case for editor verification demos."""
    exists = conn.execute(
        "SELECT id FROM submissions WHERE story_url = ?",
        (SAMPLE_STORY_URL,),
    ).fetchone()
    if exists:
        print(f"[seed] Sample research submission already present (id={exists['id']})")
        return

    evidence = [
        "https://www.propublica.org/article/connecticut-passes-towing-law-reform",
        "https://ctmirror.org/2025/05/30/connecticut-passes-towing-law-reform/",
        "https://www.cga.ct.gov/2025/act/pa/pdf/2025PA-00055-R00HB-07162-PA.pdf",
        "https://www.propublica.org/article/propublica-and-the-connecticut-mirror-win-pulitzer-prize-for-local-reporting",
    ]
    cur = conn.execute(
        """
        INSERT INTO submissions (
          submitter_name, submitter_email, submitter_role, relationship_to_story,
          outlet, country, story_title, story_url, theme, published_label,
          author_name, claimed_case_type, witness_summary, impact_summary,
          evidence_urls, notes, status, ai_status, research_status, research_stage
        ) VALUES (
          ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'new', 'pending', 'idle', 'idle'
        )
        """,
        (
            "Maya Chen",
            "maya.chen@example.com",
            "Reader / researcher",
            "reader",
            "The Connecticut Mirror / ProPublica",
            "United States",
            "Gone in 15 Days: How the Connecticut DMV Allows Tow Companies to Sell People’s Cars",
            SAMPLE_STORY_URL,
            "Accountability",
            "January 5, 2025",
            "Dave Altimari, Ginny Monk, Haru Coryne",
            "both",
            (
                "Documented how Connecticut’s short 15-day window let tow companies sell residents’ cars—"
                "often after apartment parking disputes—and how DMV oversight failed, including "
                "undervaluation patterns and related follow-ups."
            ),
            (
                "In May 2025 the legislature passed HB 7162 (Public Act 25-55), overhauling century-old "
                "towing rules (notice, credit cards, belongings access, longer sale window). Reforms took "
                "effect Oct 1, 2025. The series later won the Pulitzer Prize for Local Reporting."
            ),
            json.dumps(evidence),
            (
                "Seeded sample for desk research pipeline. Strong impact candidate: original investigation "
                "+ statute PDF + reform coverage. Check causality language carefully before sealing."
            ),
        ),
    )
    print(f"[seed] Created sample research submission id={cur.lastrowid} (On the Hook / CT towing)")


def seed_all() -> None:
    init_db()
    with get_db() as conn:
        seed_users(conn)
        seed_access_control(conn)
        seed_sample_submission(conn)
        if _count(conn, "stories") == 0:
            print(
                "[seed] No stories found. Copy app/backend/data/journalism-matters.db "
                "or run the legacy Express seed once, then restart the API."
            )
