"""Load LLM prompt templates from app/api/prompts/."""

from __future__ import annotations

from functools import lru_cache
from pathlib import Path

from app.core.config import API_DIR

PROMPTS_DIR = API_DIR / "prompts"


@lru_cache(maxsize=32)
def load_prompt(*parts: str) -> str:
    """Load a prompt file relative to prompts/, e.g. load_prompt('submission_analysis', 'system.txt')."""
    path = PROMPTS_DIR.joinpath(*parts)
    if not path.is_file():
        raise FileNotFoundError(f"Prompt not found: {path}")
    return path.read_text(encoding="utf-8").strip()


def fill_prompt(template: str, values: dict[str, str]) -> str:
    filled = template
    for key, value in values.items():
        filled = filled.replace("{" + key + "}", value if value is not None else "")
    return filled
