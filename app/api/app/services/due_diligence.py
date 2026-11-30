"""Author + nominator social due diligence (Apify scrape → LLM analysis)."""

from __future__ import annotations

import json
import re
from typing import Any
from urllib.parse import urlparse

from app.services.apify_linkedin import process_linkedin_data, scrape_linkedin_profile
from app.services.apify_twitter import process_x_data, scrape_x_profile
from app.services.llm import chat_completion, llm_configured
from app.services.prompts import fill_prompt, load_prompt
from app.services.website_scraper import normalize_website_url, scrape_website


def _scrape_linkedin_text(url: str) -> tuple[str, str]:
    raw, err = scrape_linkedin_profile(url)
    if err:
        return "", err
    return process_linkedin_data(raw), ""


def _scrape_x_text(url: str) -> tuple[str, str]:
    raw, err = scrape_x_profile(url)
    if err:
        return "", err
    return process_x_data(raw), ""


def _scrape_website_text(url: str) -> tuple[str, str]:
    text = scrape_website(url)
    if not text:
        return "", "Website fetch returned no readable text (blocked, empty, or timeout)"
    return text, ""


def _excerpt(text: str, limit: int = 400) -> str:
    text = re.sub(r"\s+", " ", (text or "")).strip()
    return text if len(text) <= limit else text[: limit - 1].rstrip() + "…"


def _normalize_linkedin_url(value: str) -> str:
    v = (value or "").strip()
    if not v:
        return ""
    if "://" not in v:
        v = f"https://{v}"
    try:
        parsed = urlparse(v)
        host = (parsed.hostname or "").lower()
        if "linkedin.com" not in host:
            return v
        return f"https://www.linkedin.com{parsed.path.rstrip('/')}"
    except Exception:
        return v


def _parse_json(raw: str) -> dict[str, Any]:
    cleaned = re.sub(r"^```json\s*", "", raw.strip(), flags=re.I)
    cleaned = re.sub(r"^```\s*", "", cleaned)
    cleaned = re.sub(r"\s*```$", "", cleaned)
    data = json.loads(cleaned)
    return data if isinstance(data, dict) else {}


def _string_list(value: Any) -> list[str]:
    if isinstance(value, list):
        return [str(x).strip() for x in value if str(x).strip()]
    if value is None or value == "":
        return []
    return [str(value).strip()]


def _normalize_analysis(data: dict[str, Any], *, role: str, platform: str) -> dict[str, Any]:
    conf = data.get("identity_confidence") or 0
    try:
        conf = float(conf)
    except (TypeError, ValueError):
        conf = 0.0
    conf = max(0.0, min(1.0, conf))
    out: dict[str, Any] = {
        "subject_role": role,
        "platform": platform,
        "identity_confidence": conf,
        "summary": str(data.get("summary") or "").strip(),
        "headline_or_bio": str(data.get("headline_or_bio") or "").strip(),
        "current_affiliation": str(data.get("current_affiliation") or "").strip(),
        "credibility_signals": _string_list(data.get("credibility_signals")),
        "conflict_or_risk_flags": _string_list(data.get("conflict_or_risk_flags")),
        "follow_up_questions": _string_list(data.get("follow_up_questions")),
        "missing_from_profile": _string_list(data.get("missing_from_profile")),
    }
    if role == "author":
        out["beat_or_expertise"] = _string_list(data.get("beat_or_expertise"))
        out["alignment_with_story"] = _string_list(data.get("alignment_with_story"))
    else:
        out["relationship_plausibility"] = _string_list(data.get("relationship_plausibility"))
    return out


def _analyze_profile(
    *,
    role: str,
    platform: str,
    prompt_name: str,
    profile_data: str,
    values: dict[str, str],
) -> dict[str, Any] | None:
    if not profile_data.strip() or not llm_configured():
        return None
    system = load_prompt("due_diligence", "system.txt")
    user = fill_prompt(load_prompt("due_diligence", prompt_name), {**values, "profile_data": profile_data})
    raw = chat_completion(
        [
            {"role": "system", "content": system},
            {"role": "user", "content": user},
        ],
        temperature=0.15,
        json_mode=True,
    )
    return _normalize_analysis(_parse_json(raw), role=role, platform=platform)


def _story_values(row: dict[str, Any]) -> dict[str, str]:
    return {
        "story_title": str(row.get("story_title") or "—"),
        "outlet": str(row.get("outlet") or "—"),
        "country": str(row.get("country") or "—"),
        "theme": str(row.get("theme") or "—"),
        "claimed_case_type": str(row.get("claimed_case_type") or "unclear"),
        "relationship_to_story": str(row.get("relationship_to_story") or "—"),
        "submitter_role": str(row.get("submitter_role") or "—"),
    }


def run_due_diligence_checks(row: dict[str, Any]) -> list[dict[str, Any]]:
    """Scrape + analyse author/nominator LinkedIn, X, and author website. Returns artifact dicts."""
    base = _story_values(row)
    targets = [
        {
            "role": "author",
            "platform": "linkedin",
            "prompt": "author_linkedin.txt",
            "kind": "author",
            "url": _normalize_linkedin_url(str(row.get("author_linkedin") or "")),
            "person_name": str(row.get("author_name") or "—"),
            "label": "Author · LinkedIn",
            "scrape": _scrape_linkedin_text,
        },
        {
            "role": "author",
            "platform": "x",
            "prompt": "author_x.txt",
            "kind": "author",
            "url": str(row.get("author_twitter") or "").strip(),
            "person_name": str(row.get("author_name") or "—"),
            "label": "Author · X",
            "scrape": _scrape_x_text,
        },
        {
            "role": "author",
            "platform": "website",
            "prompt": "author_website.txt",
            "kind": "author",
            "url": normalize_website_url(str(row.get("author_website") or "")),
            "person_name": str(row.get("author_name") or "—"),
            "label": "Author · Website",
            "scrape": _scrape_website_text,
        },
        {
            "role": "nominator",
            "platform": "linkedin",
            "prompt": "nominator_linkedin.txt",
            "kind": "other",
            "url": _normalize_linkedin_url(str(row.get("submitter_linkedin") or "")),
            "person_name": str(row.get("submitter_name") or "—"),
            "label": "Nominator · LinkedIn",
            "scrape": _scrape_linkedin_text,
        },
        {
            "role": "nominator",
            "platform": "x",
            "prompt": "nominator_x.txt",
            "kind": "other",
            "url": str(row.get("submitter_twitter") or "").strip(),
            "person_name": str(row.get("submitter_name") or "—"),
            "label": "Nominator · X",
            "scrape": _scrape_x_text,
        },
    ]

    artifacts: list[dict[str, Any]] = []
    for t in targets:
        url = t["url"]
        if not url:
            continue
        try:
            profile_text, scrape_err = t["scrape"](url)
        except Exception as err:
            print(f"[due_diligence] scrape failed {t['label']}: {err}")
            artifacts.append(
                {
                    "kind": t["kind"],
                    "url": url if url.startswith("http") else "",
                    "title": f"{t['label']} diligence failed",
                    "excerpt": _excerpt(str(err), 280),
                    "source_label": t["label"],
                    "published_label": "",
                    "meta": {
                        "stage": "due_diligence",
                        "role": t["role"],
                        "platform": t["platform"],
                        "error": str(err)[:400],
                    },
                    "status": "failed",
                }
            )
            continue

        if scrape_err or not profile_text:
            reason = scrape_err or "No profile text after scrape."
            artifacts.append(
                {
                    "kind": t["kind"],
                    "url": url if url.startswith("http") else "",
                    "title": f"{t['label']} — no profile data",
                    "excerpt": _excerpt(reason, 320),
                    "source_label": t["label"],
                    "published_label": "",
                    "meta": {
                        "stage": "due_diligence",
                        "role": t["role"],
                        "platform": t["platform"],
                        "error": reason[:400],
                    },
                    "status": "failed",
                }
            )
            continue

        analysis = None
        try:
            analysis = _analyze_profile(
                role=t["role"],
                platform=t["platform"],
                prompt_name=t["prompt"],
                profile_data=profile_text[:12000],
                values={
                    **base,
                    "person_name": t["person_name"],
                    "profile_url": url,
                },
            )
        except Exception as err:
            print(f"[due_diligence] LLM failed {t['label']}: {err}")
            artifacts.append(
                {
                    "kind": t["kind"],
                    "url": url if url.startswith("http") else "",
                    "title": f"{t['label']} — analysis failed",
                    "excerpt": _excerpt(str(err), 280),
                    "source_label": t["label"],
                    "published_label": "",
                    "meta": {
                        "stage": "due_diligence",
                        "role": t["role"],
                        "platform": t["platform"],
                        "error": str(err)[:400],
                    },
                    "status": "failed",
                }
            )
            continue

        summary = (analysis or {}).get("summary") or "Profile scraped; no LLM summary."
        conf = (analysis or {}).get("identity_confidence")
        conf_label = f"{int(round(float(conf or 0) * 100))}%" if conf is not None else "—"
        artifacts.append(
            {
                "kind": t["kind"],
                "url": url if url.startswith("http") else "",
                "title": f"{t['label']} diligence",
                "excerpt": _excerpt(f"Identity confidence {conf_label}. {summary}", 420),
                "source_label": t["label"],
                "published_label": "",
                "meta": {
                    "stage": "due_diligence",
                    "role": t["role"],
                    "platform": t["platform"],
                    "analysis": analysis or {},
                    "profile_text_chars": len(profile_text),
                },
                "status": "ready",
            }
        )
    return artifacts
