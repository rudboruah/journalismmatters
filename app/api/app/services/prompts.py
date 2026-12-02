"""LLM prompt templates: files are defaults; SQLite holds live admin edits."""

from __future__ import annotations

from pathlib import Path
from typing import Any

from app.core.config import API_DIR
from app.db.database import get_db

PROMPTS_DIR = API_DIR / "prompts"

# Friendly metadata for the admin UI. Keys match relative paths under prompts/.
PROMPT_CATALOG: list[dict[str, str]] = [
    {
        "key": "submission_analysis/system.txt",
        "category": "Submission analysis",
        "label": "System",
        "description": "Editorial assessment framework for nominations (case type, signals, risks).",
    },
    {
        "key": "submission_analysis/user.txt",
        "category": "Submission analysis",
        "label": "User",
        "description": "Filled with nomination fields and research artifacts when briefing.",
    },
    {
        "key": "due_diligence/system.txt",
        "category": "Due diligence",
        "label": "System",
        "description": "Shared instructions for author/nominator social profile analysis.",
    },
    {
        "key": "due_diligence/author_linkedin.txt",
        "category": "Due diligence",
        "label": "Author · LinkedIn",
        "description": "Analyse scraped LinkedIn data for the story author.",
    },
    {
        "key": "due_diligence/author_x.txt",
        "category": "Due diligence",
        "label": "Author · X",
        "description": "Analyse scraped X/Twitter data for the story author.",
    },
    {
        "key": "due_diligence/author_website.txt",
        "category": "Due diligence",
        "label": "Author · Website",
        "description": "Analyse author website / publisher profile text.",
    },
    {
        "key": "due_diligence/nominator_linkedin.txt",
        "category": "Due diligence",
        "label": "Nominator · LinkedIn",
        "description": "Analyse nominator LinkedIn for relationship plausibility.",
    },
    {
        "key": "due_diligence/nominator_x.txt",
        "category": "Due diligence",
        "label": "Nominator · X",
        "description": "Analyse nominator X/Twitter for relationship plausibility.",
    },
    {
        "key": "story_draft/system.txt",
        "category": "Story draft",
        "label": "System",
        "description": "House style for drafting a public impact story from a nomination.",
    },
    {
        "key": "story_draft/user.txt",
        "category": "Story draft",
        "label": "User",
        "description": "Filled with submission + research context when drafting.",
    },
    {
        "key": "distillation/system.txt",
        "category": "Distillation",
        "label": "System",
        "description": "Shared rules for peeling an article layer by layer.",
    },
    {
        "key": "distillation/frame.txt",
        "category": "Distillation",
        "label": "Frame",
        "description": "Headline and lede: protagonist, problem, and the implied so-what.",
    },
    {
        "key": "distillation/language.txt",
        "category": "Distillation",
        "label": "Language",
        "description": "Diction only: labels, metaphors, passive voice, false certainty.",
    },
    {
        "key": "distillation/emotion.txt",
        "category": "Distillation",
        "label": "Emotion",
        "description": "The feeling the text asks for, and whether a quote or the narrator is asking.",
    },
    {
        "key": "distillation/voices.txt",
        "category": "Distillation",
        "label": "Voices",
        "description": "Who is quoted, paraphrased, or left unheard.",
    },
    {
        "key": "distillation/selection.txt",
        "category": "Distillation",
        "label": "Selection",
        "description": "What leads, what is buried, and what the text never answers.",
    },
    {
        "key": "distillation/house.txt",
        "category": "Distillation",
        "label": "House and author",
        "description": "Outlet line and author stake, only when diligence or the text supports it.",
    },
    {
        "key": "distillation/assumptions.txt",
        "category": "Distillation",
        "label": "Assumptions",
        "description": "What must be true for the impact claim, plus one competing reading.",
    },
    {
        "key": "distillation/residue.txt",
        "category": "Distillation",
        "label": "Residue",
        "description": "Held claims, contested claims, and the argument left after the peel.",
    },
    {
        "key": "desk/nominee_questions.txt",
        "category": "Desk email",
        "label": "Questions to nominee",
        "description": "Drafts the email that asks the nominee the open editor questions.",
    },
]


def _safe_path(key: str) -> Path:
    """Resolve key to a file under PROMPTS_DIR; reject path traversal."""
    key = (key or "").strip().replace("\\", "/")
    if not key or key.startswith("/") or ".." in key.split("/"):
        raise ValueError("Invalid prompt key")
    path = (PROMPTS_DIR / key).resolve()
    root = PROMPTS_DIR.resolve()
    if not str(path).startswith(str(root) + "/") and path != root:
        raise ValueError("Invalid prompt key")
    return path


def _read_file(key: str) -> str:
    path = _safe_path(key)
    if not path.is_file():
        raise FileNotFoundError(f"Prompt not found: {path}")
    return path.read_text(encoding="utf-8").strip()


def _meta_for(key: str) -> dict[str, str]:
    for item in PROMPT_CATALOG:
        if item["key"] == key:
            return item
    parts = key.split("/")
    return {
        "key": key,
        "category": parts[0].replace("_", " ").title() if parts else "Other",
        "label": parts[-1] if parts else key,
        "description": "",
    }


def ensure_prompts_seeded() -> None:
    """Insert any missing prompts from disk (does not overwrite admin edits)."""
    if not PROMPTS_DIR.is_dir():
        return
    with get_db() as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS prompts (
              key TEXT PRIMARY KEY,
              category TEXT NOT NULL DEFAULT '',
              label TEXT NOT NULL DEFAULT '',
              description TEXT NOT NULL DEFAULT '',
              body TEXT NOT NULL,
              updated_at TEXT NOT NULL DEFAULT (datetime('now')),
              updated_by INTEGER REFERENCES users(id)
            )
            """
        )
        # Catalog first, then any extra .txt files on disk.
        keys = [c["key"] for c in PROMPT_CATALOG]
        for path in sorted(PROMPTS_DIR.rglob("*.txt")):
            rel = str(path.relative_to(PROMPTS_DIR)).replace("\\", "/")
            if rel not in keys:
                keys.append(rel)
        for key in keys:
            meta = _meta_for(key)
            try:
                body = _read_file(key)
            except (FileNotFoundError, ValueError):
                continue
            existing = conn.execute("SELECT key FROM prompts WHERE key = ?", (key,)).fetchone()
            if existing:
                # Refresh labels only — never clobber admin-edited body.
                conn.execute(
                    """
                    UPDATE prompts
                    SET category = ?, label = ?, description = ?
                    WHERE key = ?
                    """,
                    (meta["category"], meta["label"], meta["description"], key),
                )
            else:
                conn.execute(
                    """
                    INSERT INTO prompts (key, category, label, description, body)
                    VALUES (?, ?, ?, ?, ?)
                    """,
                    (key, meta["category"], meta["label"], meta["description"], body),
                )


def load_prompt(*parts: str) -> str:
    """Load a prompt by path parts, e.g. load_prompt('submission_analysis', 'system.txt').

    Prefers the SQLite body (admin-edited); falls back to the file on disk.
    """
    key = "/".join(parts)
    try:
        with get_db() as conn:
            row = conn.execute("SELECT body FROM prompts WHERE key = ?", (key,)).fetchone()
            if row and (row["body"] or "").strip():
                return str(row["body"]).strip()
    except Exception:
        pass
    return _read_file(key)


def fill_prompt(template: str, values: dict[str, str]) -> str:
    filled = template
    for key, value in values.items():
        filled = filled.replace("{" + key + "}", value if value is not None else "")
    return filled


def list_prompts() -> list[dict[str, Any]]:
    ensure_prompts_seeded()
    with get_db() as conn:
        rows = conn.execute(
            """
            SELECT p.key, p.category, p.label, p.description, p.body, p.updated_at, p.updated_by,
                   u.name AS updated_by_name
            FROM prompts p
            LEFT JOIN users u ON u.id = p.updated_by
            ORDER BY p.category COLLATE NOCASE, p.label COLLATE NOCASE
            """
        ).fetchall()
    out: list[dict[str, Any]] = []
    for r in rows:
        file_body = ""
        try:
            file_body = _read_file(r["key"])
        except Exception:
            file_body = ""
        body = str(r["body"] or "")
        out.append(
            {
                "key": r["key"],
                "category": r["category"],
                "label": r["label"],
                "description": r["description"],
                "body": body,
                "updated_at": r["updated_at"],
                "updated_by": r["updated_by"],
                "updated_by_name": r["updated_by_name"],
                "dirty": body.strip() != file_body.strip(),
                "char_count": len(body),
            }
        )
    return out


def get_prompt(key: str) -> dict[str, Any]:
    ensure_prompts_seeded()
    with get_db() as conn:
        row = conn.execute(
            """
            SELECT p.key, p.category, p.label, p.description, p.body, p.updated_at, p.updated_by,
                   u.name AS updated_by_name
            FROM prompts p
            LEFT JOIN users u ON u.id = p.updated_by
            WHERE p.key = ?
            """,
            (key,),
        ).fetchone()
    if not row:
        raise LookupError("Prompt not found")
    file_body = ""
    try:
        file_body = _read_file(key)
    except Exception:
        file_body = ""
    body = str(row["body"] or "")
    return {
        "key": row["key"],
        "category": row["category"],
        "label": row["label"],
        "description": row["description"],
        "body": body,
        "file_body": file_body,
        "updated_at": row["updated_at"],
        "updated_by": row["updated_by"],
        "updated_by_name": row["updated_by_name"],
        "dirty": body.strip() != file_body.strip(),
        "char_count": len(body),
    }


def save_prompt(key: str, body: str, *, user_id: int | None) -> dict[str, Any]:
    ensure_prompts_seeded()
    text = (body or "").rstrip() + ("\n" if body else "")
    if not text.strip():
        raise ValueError("Prompt body cannot be empty")
    with get_db() as conn:
        cur = conn.execute(
            """
            UPDATE prompts
            SET body = ?, updated_at = datetime('now'), updated_by = ?
            WHERE key = ?
            """,
            (text.strip(), user_id, key),
        )
        if cur.rowcount == 0:
            raise LookupError("Prompt not found")
    return get_prompt(key)


def reset_prompt(key: str, *, user_id: int | None) -> dict[str, Any]:
    """Restore body from the on-disk default file."""
    file_body = _read_file(key)
    return save_prompt(key, file_body, user_id=user_id)
