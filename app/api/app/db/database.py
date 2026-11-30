from __future__ import annotations

import shutil
import sqlite3
import uuid
from contextlib import contextmanager
from pathlib import Path
from typing import Any, Iterator

from app.core.config import API_DIR, ROOT_DIR, get_settings

SCHEMA_PATH = Path(__file__).with_name("schema.sql")

_MIGRATIONS: list[tuple[str, str, str]] = [
    ("users", "active", "active INTEGER NOT NULL DEFAULT 1"),
    ("users", "avatar_url", "avatar_url TEXT NOT NULL DEFAULT ''"),
    ("users", "editorial_title", "editorial_title TEXT NOT NULL DEFAULT ''"),
    ("submissions", "uuid", "uuid TEXT NOT NULL DEFAULT ''"),
    ("submissions", "relationship_to_story", "relationship_to_story TEXT NOT NULL DEFAULT ''"),
    ("submissions", "submitter_linkedin", "submitter_linkedin TEXT NOT NULL DEFAULT ''"),
    ("submissions", "submitter_twitter", "submitter_twitter TEXT NOT NULL DEFAULT ''"),
    ("submissions", "published_label", "published_label TEXT NOT NULL DEFAULT ''"),
    ("submissions", "author_name", "author_name TEXT NOT NULL DEFAULT ''"),
    ("submissions", "author_linkedin", "author_linkedin TEXT NOT NULL DEFAULT ''"),
    ("submissions", "author_twitter", "author_twitter TEXT NOT NULL DEFAULT ''"),
    ("submissions", "author_website", "author_website TEXT NOT NULL DEFAULT ''"),
    ("submissions", "claimed_case_type", "claimed_case_type TEXT NOT NULL DEFAULT 'unclear'"),
    ("submissions", "witness_summary", "witness_summary TEXT NOT NULL DEFAULT ''"),
    ("submissions", "evidence_urls", "evidence_urls TEXT NOT NULL DEFAULT '[]'"),
    ("submissions", "ai_status", "ai_status TEXT NOT NULL DEFAULT 'pending'"),
    ("submissions", "ai_analysis", "ai_analysis TEXT"),
    ("submissions", "ai_analyzed_at", "ai_analyzed_at TEXT"),
    ("submissions", "editor_case_type", "editor_case_type TEXT"),
    ("submissions", "verification_checklist", "verification_checklist TEXT NOT NULL DEFAULT '{}'"),
    ("submissions", "seal_reviewer_name", "seal_reviewer_name TEXT NOT NULL DEFAULT ''"),
    ("submissions", "seal_reviewer_role", "seal_reviewer_role TEXT NOT NULL DEFAULT ''"),
    ("submissions", "seal_auth_note", "seal_auth_note TEXT NOT NULL DEFAULT ''"),
    ("submissions", "sealed_at", "sealed_at TEXT"),
    ("submissions", "sealed_by", "sealed_by INTEGER"),
    ("submissions", "research_status", "research_status TEXT NOT NULL DEFAULT 'idle'"),
    ("submissions", "research_stage", "research_stage TEXT NOT NULL DEFAULT 'idle'"),
    ("submissions", "draft_story_id", "draft_story_id INTEGER"),
    ("stories", "active", "active INTEGER NOT NULL DEFAULT 1"),
]


def _maybe_copy_legacy_db(target: Path) -> None:
    if target.exists():
        return
    legacy_dir = ROOT_DIR / "app" / "backend" / "data"
    legacy = legacy_dir / "journalism-matters.db"
    if legacy.exists():
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(legacy, target)
        for suffix in ("-wal", "-shm"):
            side = Path(str(legacy) + suffix)
            if side.exists():
                shutil.copy2(side, Path(str(target) + suffix))
        print(f"[db] Copied legacy SQLite from {legacy}")
    legacy_uploads = legacy_dir / "uploads"
    uploads = get_settings().uploads_dir
    has_files = uploads.exists() and any(p.is_file() for p in uploads.rglob("*"))
    if legacy_uploads.is_dir() and not has_files:
        uploads.mkdir(parents=True, exist_ok=True)
        for item in legacy_uploads.iterdir():
            dest = uploads / item.name
            if item.is_dir():
                shutil.copytree(item, dest, dirs_exist_ok=True)
            else:
                shutil.copy2(item, dest)
        print(f"[db] Copied legacy uploads from {legacy_uploads}")


def connect() -> sqlite3.Connection:
    settings = get_settings()
    path = settings.db_path
    path.parent.mkdir(parents=True, exist_ok=True)
    _maybe_copy_legacy_db(path)
    conn = sqlite3.connect(str(path), check_same_thread=False)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode = WAL")
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


@contextmanager
def get_db() -> Iterator[sqlite3.Connection]:
    conn = connect()
    try:
        yield conn
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def table_columns(conn: sqlite3.Connection, table: str) -> set[str]:
    rows = conn.execute(f"PRAGMA table_info({table})").fetchall()
    return {r["name"] for r in rows}


def add_column_if_missing(conn: sqlite3.Connection, table: str, name: str, ddl: str) -> None:
    if name in table_columns(conn, table):
        return
    conn.execute(f"ALTER TABLE {table} ADD COLUMN {ddl}")


def ensure_submission_uuids(conn: sqlite3.Connection) -> None:
    if "uuid" not in table_columns(conn, "submissions"):
        return
    missing = conn.execute(
        "SELECT id FROM submissions WHERE uuid IS NULL OR trim(uuid) = ''"
    ).fetchall()
    for row in missing:
        conn.execute(
            "UPDATE submissions SET uuid = ? WHERE id = ?",
            (str(uuid.uuid4()), row["id"]),
        )
    conn.execute(
        "CREATE UNIQUE INDEX IF NOT EXISTS idx_submissions_uuid ON submissions(uuid) WHERE uuid != ''"
    )


def migrate_submission_published_status(conn: sqlite3.Connection) -> None:
    """Publishing is a story concern — fold legacy nomination `published` into `accepted`."""
    if "status" not in table_columns(conn, "submissions"):
        return
    # Free links to deactivated stories so Accepted nominations can draft again.
    if "draft_story_id" in table_columns(conn, "submissions") and "active" in table_columns(
        conn, "stories"
    ):
        conn.execute(
            """
            UPDATE submissions
            SET draft_story_id = NULL, updated_at = datetime('now')
            WHERE draft_story_id IS NOT NULL
              AND draft_story_id IN (
                SELECT id FROM stories WHERE COALESCE(active, 1) = 0
              )
            """
        )
    changed = conn.execute(
        """
        UPDATE submissions
        SET status = 'accepted', updated_at = datetime('now')
        WHERE status = 'published'
        """
    ).rowcount
    if changed:
        print(f"[migrate] Moved {changed} nomination(s) from published → accepted")


def init_db() -> None:
    settings = get_settings()
    # Ensure DB (and optional legacy uploads) exist before creating empty avatar dirs.
    with get_db() as conn:
        conn.executescript(SCHEMA_PATH.read_text())
        for table, name, ddl in _MIGRATIONS:
            try:
                add_column_if_missing(conn, table, name, ddl)
            except sqlite3.OperationalError:
                # Table may not exist yet on first create before script runs — ignore.
                pass
        try:
            if "active" in table_columns(conn, "stories"):
                conn.execute(
                    "CREATE INDEX IF NOT EXISTS idx_stories_active ON stories(active)"
                )
        except sqlite3.OperationalError:
            pass
        try:
            ensure_submission_uuids(conn)
        except sqlite3.OperationalError:
            pass
        try:
            migrate_submission_published_status(conn)
        except sqlite3.OperationalError:
            pass
    try:
        from app.services.prompts import ensure_prompts_seeded

        ensure_prompts_seeded()
    except Exception as err:
        print(f"[db] prompt seed skipped: {err}")
    settings.uploads_dir.mkdir(parents=True, exist_ok=True)
    (settings.uploads_dir / "avatars").mkdir(parents=True, exist_ok=True)
    (settings.uploads_dir / "stories").mkdir(parents=True, exist_ok=True)


def row_to_dict(row: sqlite3.Row | None) -> dict[str, Any] | None:
    if row is None:
        return None
    return dict(row)


def rows_to_dicts(rows: list[sqlite3.Row]) -> list[dict[str, Any]]:
    return [dict(r) for r in rows]
