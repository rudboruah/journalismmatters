"""LLM draft: verified submission → public Stories draft (JM house style)."""

from __future__ import annotations

import json
import re
from typing import Any
from urllib.parse import urlparse

import httpx
from bs4 import BeautifulSoup

from app.core.constants import slugify
from app.db.database import get_db
from app.services.geo import resolve_coords
from app.services.llm import chat_completion, llm_configured
from app.services.prompts import fill_prompt, load_prompt
from app.services.research import FETCH_HEADERS, _extract_image_url
from app.services.story_images import save_story_image_from_url

REGION_HINTS: list[tuple[str, tuple[str, ...]]] = [
    ("Europe", ("united kingdom", "uk", "germany", "france", "sweden", "bulgaria", "italy", "spain", "netherlands", "belgium", "ireland", "poland", "denmark", "norway", "finland", "switzerland", "austria", "portugal", "greece", "czech", "romania", "hungary")),
    ("North America", ("united states", "usa", "u.s.", "canada", "mexico")),
    ("Latin America", ("colombia", "brazil", "argentina", "chile", "peru", "venezuela", "ecuador", "bolivia", "uruguay", "paraguay", "guatemala", "honduras", "nicaragua", "el salvador", "costa rica", "panama", "cuba")),
    ("Africa", ("nigeria", "kenya", "south africa", "ghana", "ethiopia", "uganda", "tanzania", "senegal", "egypt", "morocco", "congo", "drc")),
    ("Asia", ("india", "china", "japan", "indonesia", "philippines", "pakistan", "bangladesh", "vietnam", "thailand", "malaysia", "singapore", "south korea", "taiwan", "sri lanka")),
    ("Middle East", ("israel", "lebanon", "jordan", "iraq", "iran", "saudi", "uae", "qatar", "syria", "turkey", "palestine", "yemen")),
    ("Oceania", ("australia", "new zealand", "fiji", "papua")),
]


def _parse_json(raw: str) -> dict[str, Any]:
    cleaned = re.sub(r"^```json\s*", "", raw.strip(), flags=re.I)
    cleaned = re.sub(r"^```\s*", "", cleaned)
    cleaned = re.sub(r"\s*```$", "", cleaned)
    data = json.loads(cleaned)
    if not isinstance(data, dict):
        raise ValueError("LLM did not return a JSON object")
    return data


def _safe_list_str(value: Any) -> list[str]:
    if not isinstance(value, list):
        return []
    return [str(x).strip() for x in value if str(x).strip()]


def _safe_what_changed(value: Any) -> list[dict[str, str]]:
    out: list[dict[str, str]] = []
    if not isinstance(value, list):
        return out
    for item in value:
        if not isinstance(item, dict):
            continue
        title = str(item.get("title") or "").strip()
        text = str(item.get("text") or "").strip()
        if title or text:
            out.append({"title": title or "What changed", "text": text})
    return out


def _guess_region(country: str) -> str:
    c = (country or "").strip().lower()
    if not c:
        return "Global"
    for region, needles in REGION_HINTS:
        if any(n in c for n in needles):
            return region
    return "Global"


def _format_example_story(row: dict[str, Any]) -> str:
    def jload(key: str, fallback):
        try:
            return json.loads(row.get(key) or "")
        except Exception:
            return fallback

    bw = jload("bearing_witness", [])
    wc = jload("what_changed", [])
    why = jload("why_it_mattered", [])
    return (
        f"TITLE: {row.get('title')}\n"
        f"LEDE: {row.get('lede')}\n"
        f"THEME: {row.get('theme')} | COUNTRY: {row.get('country')} | REGION: {row.get('region')}\n"
        f"OUTLET: {row.get('outlet')} ({row.get('outlet_type')})\n"
        f"PUBLISHED: {row.get('published_label')} | YEAR: {row.get('year_label')}\n"
        f"METHOD: {row.get('method')}\n"
        f"IMPACT_TYPE: {row.get('impact_type')}\n"
        f"IMPACT_SUMMARY: {row.get('impact_summary')}\n"
        f"BYLINE: {row.get('byline')}\n"
        f"BEARING_WITNESS: {json.dumps(bw, ensure_ascii=False)}\n"
        f"WHAT_CHANGED: {json.dumps(wc, ensure_ascii=False)}\n"
        f"WHAT_CHANGED_NOTE: {row.get('what_changed_note')}\n"
        f"WHY_IT_MATTERED: {json.dumps(why, ensure_ascii=False)}\n"
        f"QUOTE: {row.get('quote_text')} — {row.get('quote_attribution')}\n"
        f"NEWSROOM_TODAY: {row.get('newsroom_today')}\n"
    )


def _load_example_stories(conn, *, limit: int = 2) -> str:
    # Prefer polished published stories without placeholder brackets.
    rows = conn.execute(
        """
        SELECT * FROM stories
        WHERE status = 'published'
          AND COALESCE(active, 1) = 1
          AND lede != ''
          AND bearing_witness NOT LIKE '%[%'
          AND what_changed NOT LIKE '%[%'
        ORDER BY featured DESC, id ASC
        LIMIT ?
        """,
        (limit,),
    ).fetchall()
    if not rows:
        rows = conn.execute(
            """
            SELECT * FROM stories
            WHERE status = 'published' AND COALESCE(active, 1) = 1
            ORDER BY featured DESC, id ASC LIMIT ?
            """,
            (limit,),
        ).fetchall()
    if not rows:
        return "No published examples in the database yet. Follow Journalism Matters civic documentary tone."
    return "\n---\n".join(_format_example_story(dict(r)) for r in rows)


def _load_artifacts_block(conn, submission_id: int) -> str:
    rows = conn.execute(
        """
        SELECT kind, title, url, excerpt, source_label, meta_json
        FROM research_artifacts
        WHERE submission_id = ? AND status = 'ready'
        ORDER BY id ASC
        LIMIT 25
        """,
        (submission_id,),
    ).fetchall()
    if not rows:
        return "None."
    lines = []
    for i, r in enumerate(rows, 1):
        meta = {}
        try:
            meta = json.loads(r["meta_json"] or "{}")
        except Exception:
            meta = {}
        if meta.get("stage") == "briefing":
            continue
        lines.append(
            f"{i}. [{r['kind']}] {r['title'] or '—'}\n"
            f"   {r['source_label'] or ''} | {r['url'] or ''}\n"
            f"   {r['excerpt'] or ''}"
        )
    return "\n".join(lines) if lines else "None."


def _normalize_draft(data: dict[str, Any], *, submission: dict[str, Any], themes: set[str]) -> dict[str, Any]:
    theme = str(data.get("theme") or submission.get("theme") or "").strip()
    if theme not in themes:
        # Prefer submission theme if valid, else first available, else Accountability
        if (submission.get("theme") or "") in themes:
            theme = str(submission["theme"])
        elif "Accountability" in themes:
            theme = "Accountability"
        elif themes:
            theme = sorted(themes)[0]
        else:
            theme = "Accountability"

    country = str(data.get("country") or submission.get("country") or "").strip()
    region = str(data.get("region") or "").strip() or _guess_region(country)

    draft = {
        "title": str(data.get("title") or submission.get("story_title") or "Untitled").strip()[:300],
        "lede": str(data.get("lede") or "").strip(),
        "theme": theme,
        "country": country,
        "region": region,
        "year_label": str(data.get("year_label") or "").strip()[:80],
        "outlet": str(data.get("outlet") or submission.get("outlet") or "").strip()[:200],
        "outlet_type": str(data.get("outlet_type") or "").strip()[:200],
        "published_label": str(data.get("published_label") or submission.get("published_label") or "").strip()[:200],
        "method": str(data.get("method") or "").strip()[:300],
        "impact_type": str(data.get("impact_type") or "").strip()[:200],
        "impact_summary": str(data.get("impact_summary") or submission.get("impact_summary") or "").strip(),
        "byline": str(data.get("byline") or "").strip()[:400],
        "bearing_witness": _safe_list_str(data.get("bearing_witness")),
        "what_changed": _safe_what_changed(data.get("what_changed")),
        "what_changed_note": str(data.get("what_changed_note") or "").strip(),
        "why_it_mattered": _safe_list_str(data.get("why_it_mattered")),
        "quote_text": str(data.get("quote_text") or "").strip(),
        "quote_attribution": str(data.get("quote_attribution") or "").strip(),
        "newsroom_today": str(data.get("newsroom_today") or "").strip(),
        "original_url": str(data.get("original_url") or submission.get("story_url") or "").strip(),
        "secondary_link_label": str(data.get("secondary_link_label") or "").strip()[:200],
        "secondary_link_url": str(data.get("secondary_link_url") or "").strip()[:2000],
        "support_label": str(data.get("support_label") or "").strip()[:200],
        "support_url": str(data.get("support_url") or "").strip()[:2000],
    }
    if draft["quote_text"].startswith("[") or "to be supplied" in draft["quote_text"].lower():
        draft["quote_text"] = ""
        draft["quote_attribution"] = ""
    if not draft["byline"] and submission.get("author_name"):
        draft["byline"] = f"Reporting by {submission['author_name']}"
    return draft


def _artifact_image_url(meta_json: str | None) -> str:
    try:
        meta = json.loads(meta_json or "{}")
    except Exception:
        return ""
    url = meta.get("image_url") if isinstance(meta, dict) else ""
    return str(url).strip() if url else ""


def _find_original_image_url(conn, submission_id: int, story_url: str) -> str:
    """Prefer research dossier image for the original story, else any ready artifact image."""
    rows = conn.execute(
        """
        SELECT kind, url, meta_json FROM research_artifacts
        WHERE submission_id = ? AND status = 'ready'
        ORDER BY
          CASE kind
            WHEN 'original_story' THEN 0
            WHEN 'evidence' THEN 1
            WHEN 'mention' THEN 2
            ELSE 3
          END,
          id ASC
        """,
        (submission_id,),
    ).fetchall()
    story_host = urlparse(story_url or "").netloc.replace("www.", "").lower()

    fallback = ""
    for row in rows:
        image_url = _artifact_image_url(row["meta_json"])
        if not image_url:
            continue
        if not fallback:
            fallback = image_url
        if row["kind"] == "original_story":
            return image_url
        host = urlparse(row["url"] or "").netloc.replace("www.", "").lower()
        if story_host and host == story_host:
            return image_url
    return fallback


def _fetch_og_image_url(page_url: str) -> str:
    if not (page_url or "").startswith(("http://", "https://")):
        return ""
    try:
        with httpx.Client(timeout=20.0, follow_redirects=True, headers=FETCH_HEADERS) as client:
            res = client.get(page_url)
        if res.status_code >= 400:
            return ""
        soup = BeautifulSoup(res.text, "lxml")
        return _extract_image_url(soup, str(res.url)) or ""
    except Exception:
        return ""


def resolve_hero_for_submission(conn, submission: dict[str, Any], *, story_id: int) -> tuple[str, str]:
    """
    Resolve a hero image for a new story draft.
    Prefer original-article og:image (research artifact or live fetch), downloaded locally.
    Falls back to a stable placeholder.
    """
    placeholders = (
        "/assets/placeholders/story-a.jpg",
        "/assets/placeholders/story-b.jpg",
    )
    slug_key = str(submission.get("story_title") or submission.get("id") or story_id)
    placeholder = placeholders[sum(ord(c) for c in slug_key) % len(placeholders)]

    story_url = str(submission.get("story_url") or "").strip()
    remote = _find_original_image_url(conn, int(submission["id"]), story_url)
    if not remote and story_url:
        remote = _fetch_og_image_url(story_url)
    if remote:
        saved = save_story_image_from_url(story_id, remote)
        if saved:
            alt = f"Image from {submission.get('outlet') or 'the original reporting'}"
            return saved, alt
    return placeholder, "Journalism Matters story image"


def draft_story_from_submission(submission_id: int, *, user_id: int) -> dict[str, Any]:
    if not llm_configured():
        raise RuntimeError("No LLM API key configured")

    with get_db() as conn:
        row = conn.execute("SELECT * FROM submissions WHERE id = ?", (submission_id,)).fetchone()
        if not row:
            raise LookupError("Submission not found")
        submission = dict(row)
        themes = {r["name"] for r in conn.execute("SELECT name FROM themes").fetchall()}
        examples = _load_example_stories(conn)
        artifacts = _load_artifacts_block(conn, submission_id)
        ai_raw = submission.get("ai_analysis") or ""
        try:
            ai_obj = json.loads(ai_raw) if ai_raw else {}
            ai_block = json.dumps(ai_obj, ensure_ascii=False, indent=2) if ai_obj else "None."
        except Exception:
            ai_block = "None."
        evidence = submission.get("evidence_urls") or "[]"
        try:
            evidence_list = json.loads(evidence)
            evidence_str = " | ".join(evidence_list) if isinstance(evidence_list, list) else str(evidence)
        except Exception:
            evidence_str = str(evidence)

        system = load_prompt("story_draft", "system.txt")
        user = fill_prompt(
            load_prompt("story_draft", "user.txt"),
            {
                "allowed_themes": ", ".join(sorted(themes)) or "Accountability",
                "example_stories": examples,
                "story_title": str(submission.get("story_title") or "—"),
                "story_url": str(submission.get("story_url") or "—"),
                "outlet": str(submission.get("outlet") or "—"),
                "country": str(submission.get("country") or "—"),
                "theme": str(submission.get("theme") or "—"),
                "published_label": str(submission.get("published_label") or "—"),
                "author_name": str(submission.get("author_name") or "—"),
                "claimed_case_type": str(submission.get("claimed_case_type") or "—"),
                "editor_case_type": str(submission.get("editor_case_type") or "—"),
                "witness_summary": str(submission.get("witness_summary") or "—"),
                "impact_summary": str(submission.get("impact_summary") or "—"),
                "evidence_urls": evidence_str or "—",
                "notes": str(submission.get("notes") or "—"),
                "ai_analysis": ai_block,
                "research_artifacts": artifacts,
            },
        )

    raw = chat_completion(
        [
            {"role": "system", "content": system},
            {"role": "user", "content": user},
        ],
        temperature=0.2,
        json_mode=True,
    )
    draft = _normalize_draft(_parse_json(raw), submission=submission, themes=themes)

    with get_db() as conn:
        base = slugify(draft["title"]) or "story"
        slug = base
        i = 2
        while conn.execute("SELECT 1 FROM stories WHERE slug = ?", (slug,)).fetchone():
            slug = f"{base}-{i}"
            i += 1

        # Temporary placeholder until we have story_id for a local download path.
        hero_image = "/assets/placeholders/story-a.jpg"
        hero_alt = "Journalism Matters story image"
        coords = resolve_coords(draft["country"])
        lat = coords[0] if coords else None
        lng = coords[1] if coords else None

        cur = conn.execute(
            """
            INSERT INTO stories (
              slug, title, lede, theme, country, region, year_label,
              outlet, outlet_type, published_label, method, impact_type, impact_summary, byline,
              hero_image, hero_alt,
              bearing_witness, what_changed, what_changed_note, why_it_mattered,
              quote_text, quote_attribution, newsroom_today,
              original_url, secondary_link_label, secondary_link_url,
              support_label, support_url, status, featured, lat, lng
            ) VALUES (
              ?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?, 'draft', 0, ?, ?
            )
            """,
            (
                slug,
                draft["title"],
                draft["lede"],
                draft["theme"],
                draft["country"],
                draft["region"],
                draft["year_label"],
                draft["outlet"],
                draft["outlet_type"],
                draft["published_label"],
                draft["method"],
                draft["impact_type"],
                draft["impact_summary"],
                draft["byline"],
                hero_image,
                hero_alt,
                json.dumps(draft["bearing_witness"], ensure_ascii=False),
                json.dumps(draft["what_changed"], ensure_ascii=False),
                draft["what_changed_note"],
                json.dumps(draft["why_it_mattered"], ensure_ascii=False),
                draft["quote_text"],
                draft["quote_attribution"],
                draft["newsroom_today"],
                draft["original_url"],
                draft["secondary_link_label"],
                draft["secondary_link_url"],
                draft["support_label"],
                draft["support_url"],
                lat,
                lng,
            ),
        )
        story_id = int(cur.lastrowid)
        hero_image, hero_alt = resolve_hero_for_submission(conn, submission, story_id=story_id)
        conn.execute(
            "UPDATE stories SET hero_image = ?, hero_alt = ? WHERE id = ?",
            (hero_image, hero_alt, story_id),
        )
        conn.execute(
            "UPDATE submissions SET draft_story_id = ?, updated_at = datetime('now') WHERE id = ?",
            (story_id, submission_id),
        )
        conn.execute(
            "INSERT INTO submission_notes (submission_id, user_id, body) VALUES (?, ?, ?)",
            (
                submission_id,
                user_id,
                f"AI drafted public story as draft #{story_id} (/{slug}). Review before publishing.",
            ),
        )
        story = dict(conn.execute("SELECT * FROM stories WHERE id = ?", (story_id,)).fetchone())

    return {"story_id": story_id, "slug": slug, "story": story}
