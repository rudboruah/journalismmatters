from __future__ import annotations

import json
import re
from typing import Any

from app.core.constants import CASE_TYPES
from app.db.database import get_db
from app.services.llm import chat_completion, llm_configured

SYSTEM = """You are an editorial research assistant for Journalism Matters, a nonprofit that documents the civic impact of independent public-interest journalism.

Use the Impact Documentation Protocol:

1. BEARING WITNESS — The journalism put something on the record.
2. IMPACT — A concrete civic outcome followed.
3. BOTH — Clear documentation AND a documented outcome.
4. UNCLEAR — Claims are vague, evidence thin, or causality overstated.

Rules:
- Do NOT invent facts. Only use the submission text, URLs, and research artifacts provided.
- Prefer research artifacts (fetched pages, mentions, official docs, videos) over unverified claims.
- Social profiles help identity and follow-up; they do NOT prove impact.
- Prefer cautious language on causality.
- Return STRICT JSON only."""


def _safe_json_array(value: str | None) -> list[str]:
    try:
        parsed = json.loads(value or "[]")
        return [x for x in parsed if isinstance(x, str)] if isinstance(parsed, list) else []
    except Exception:
        return []


def _parse_analysis(raw: str) -> dict[str, Any]:
    cleaned = re.sub(r"^```json\s*", "", raw.strip(), flags=re.I)
    cleaned = re.sub(r"^```\s*", "", cleaned)
    cleaned = re.sub(r"\s*```$", "", cleaned)
    data = json.loads(cleaned)
    if data.get("case_type") not in CASE_TYPES:
        data["case_type"] = "unclear"
    conf = data.get("confidence") or 0
    if isinstance(conf, str):
        label = conf.strip().lower()
        conf = {"high": 0.85, "medium": 0.55, "low": 0.3, "unclear": 0.2}.get(label, conf)
        try:
            conf = float(conf)
        except (TypeError, ValueError):
            conf = 0.0
    else:
        try:
            conf = float(conf)
        except (TypeError, ValueError):
            conf = 0.0
    data["confidence"] = max(0.0, min(1.0, conf))
    data["framework"] = "impact_documentation_protocol_v1"
    for key in (
        "bearing_witness_signals",
        "impact_signals",
        "missing_evidence",
        "questions_for_editor",
        "risk_flags",
    ):
        val = data.get(key) or []
        if not isinstance(val, list):
            val = [str(val)] if val else []
        data[key] = [str(x) for x in val if x is not None]
    ts = data.get("trust_signals")
    if not isinstance(ts, dict):
        ts = {"notes": str(ts) if ts else ""}
    data["trust_signals"] = {
        "author_socials_present": bool(ts.get("author_socials_present")),
        "submitter_socials_present": bool(ts.get("submitter_socials_present")),
        "evidence_links_count": int(ts.get("evidence_links_count") or 0)
        if str(ts.get("evidence_links_count") or "0").isdigit()
        or isinstance(ts.get("evidence_links_count"), (int, float))
        else 0,
        "notes": str(ts.get("notes") or ""),
        "research_artifacts_count": int(ts.get("research_artifacts_count") or 0)
        if isinstance(ts.get("research_artifacts_count"), (int, float))
        or str(ts.get("research_artifacts_count") or "").isdigit()
        else 0,
    }
    hints = data.get("editor_checklist_hints")
    if isinstance(hints, dict):
        data["editor_checklist_hints"] = {str(k): str(v) for k, v in hints.items()}
    elif isinstance(hints, list):
        data["editor_checklist_hints"] = {str(i): str(v) for i, v in enumerate(hints)}
    else:
        data["editor_checklist_hints"] = {}
    data["rationale"] = str(data.get("rationale") or "")
    return data


def _load_artifacts(conn, submission_id: int) -> list[dict[str, Any]]:
    rows = conn.execute(
        """
        SELECT kind, url, title, excerpt, source_label, published_label, status, meta_json
        FROM research_artifacts
        WHERE submission_id = ? AND status = 'ready'
        ORDER BY id ASC
        LIMIT 40
        """,
        (submission_id,),
    ).fetchall()
    out = []
    for r in rows:
        d = dict(r)
        try:
            d["meta"] = json.loads(d.pop("meta_json") or "{}")
        except Exception:
            d["meta"] = {}
            d.pop("meta_json", None)
        # Skip the LLM briefing card itself to avoid circular context
        if (d.get("meta") or {}).get("stage") == "briefing":
            continue
        out.append(d)
    return out


def _format_artifacts(artifacts: list[dict[str, Any]]) -> str:
    if not artifacts:
        return "None yet."
    lines = []
    for i, a in enumerate(artifacts, 1):
        lines.append(
            f"{i}. [{a.get('kind')}] {a.get('title') or '—'}\n"
            f"   source: {a.get('source_label') or '—'} | published: {a.get('published_label') or '—'}\n"
            f"   url: {a.get('url') or '—'}\n"
            f"   excerpt: {a.get('excerpt') or '—'}"
        )
    return "\n".join(lines)


def analyze_submission(submission_id: int, *, use_research_artifacts: bool = False) -> None:
    with get_db() as conn:
        row = conn.execute("SELECT * FROM submissions WHERE id = ?", (submission_id,)).fetchone()
        if not row:
            return
        row = dict(row)
        evidence = _safe_json_array(row.get("evidence_urls"))
        artifacts = _load_artifacts(conn, submission_id) if use_research_artifacts else []

        if not llm_configured():
            analysis = {
                "framework": "impact_documentation_protocol_v1",
                "case_type": row.get("claimed_case_type") or "unclear",
                "confidence": 0,
                "rationale": "AI analysis skipped: no LLM API key configured.",
                "bearing_witness_signals": [],
                "impact_signals": [],
                "missing_evidence": ["Configure LLM_PROVIDER and API key to enable automated assessment."],
                "questions_for_editor": ["Review the nomination manually using the verification checklist."],
                "trust_signals": {
                    "author_socials_present": bool(row.get("author_linkedin") or row.get("author_twitter")),
                    "submitter_socials_present": bool(
                        row.get("submitter_linkedin") or row.get("submitter_twitter")
                    ),
                    "evidence_links_count": len(evidence),
                    "notes": "Manual review required.",
                    "research_artifacts_count": len(artifacts),
                },
                "risk_flags": ["ai_unavailable"],
                "editor_checklist_hints": {},
            }
            conn.execute(
                """
                UPDATE submissions
                SET ai_status = 'skipped', ai_analysis = ?, ai_analyzed_at = datetime('now'),
                    updated_at = datetime('now')
                WHERE id = ?
                """,
                (json.dumps(analysis), submission_id),
            )
            return

        artifact_block = _format_artifacts(artifacts) if use_research_artifacts else "Not included in this pass."
        prompt = f"""Analyse this nomination for the editorial desk.

STORY
- Title: {row.get('story_title')}
- URL: {row.get('story_url')}
- Outlet: {row.get('outlet')}
- Country: {row.get('country')}
- Theme: {row.get('theme') or '—'}
- Published: {row.get('published_label') or '—'}
- Author/byline: {row.get('author_name') or '—'}
- Author LinkedIn: {row.get('author_linkedin') or '—'}
- Author X/Twitter: {row.get('author_twitter') or '—'}

NOMINATOR
- Name: {row.get('submitter_name')}
- Role: {row.get('submitter_role') or '—'}
- Relationship: {row.get('relationship_to_story') or '—'}
- Claimed case type: {row.get('claimed_case_type')}

CLAIMS
- Bearing witness: {row.get('witness_summary') or '—'}
- What changed: {row.get('impact_summary') or '—'}
- Evidence URLs: {' | '.join(evidence) if evidence else '—'}
- Notes: {row.get('notes') or '—'}

RESEARCH ARTIFACTS (fetched links, mentions, official docs, videos)
{artifact_block}

Return JSON with framework, case_type, confidence, rationale, bearing_witness_signals,
impact_signals, missing_evidence, questions_for_editor, trust_signals, risk_flags,
editor_checklist_hints. When research artifacts support or contradict the claims, say so
explicitly in rationale and signals."""

    try:
        raw = chat_completion(
            [{"role": "system", "content": SYSTEM}, {"role": "user", "content": prompt}],
            temperature=0.15,
            json_mode=True,
        )
        analysis = _parse_analysis(raw)
        analysis["trust_signals"]["author_socials_present"] = bool(
            row.get("author_linkedin") or row.get("author_twitter")
        )
        analysis["trust_signals"]["submitter_socials_present"] = bool(
            row.get("submitter_linkedin") or row.get("submitter_twitter")
        )
        analysis["trust_signals"]["evidence_links_count"] = len(evidence)
        analysis["trust_signals"]["research_artifacts_count"] = len(artifacts)
        if use_research_artifacts:
            analysis["trust_signals"]["notes"] = (
                (analysis["trust_signals"].get("notes") or "")
                + ("; " if analysis["trust_signals"].get("notes") else "")
                + f"Briefing used {len(artifacts)} research artifacts."
            ).strip("; ")
        with get_db() as conn:
            conn.execute(
                """
                UPDATE submissions
                SET ai_status = 'ready', ai_analysis = ?, ai_analyzed_at = datetime('now'),
                    updated_at = datetime('now')
                WHERE id = ?
                """,
                (json.dumps(analysis), submission_id),
            )
    except Exception as err:
        print("[ai] submission analysis failed", submission_id, err)
        with get_db() as conn:
            conn.execute(
                """
                UPDATE submissions
                SET ai_status = 'failed', ai_analysis = ?, ai_analyzed_at = datetime('now'),
                    updated_at = datetime('now')
                WHERE id = ?
                """,
                (
                    json.dumps(
                        {
                            "framework": "impact_documentation_protocol_v1",
                            "case_type": "unclear",
                            "confidence": 0,
                            "rationale": str(err),
                            "bearing_witness_signals": [],
                            "impact_signals": [],
                            "missing_evidence": [],
                            "questions_for_editor": ["Retry AI analysis or review manually."],
                            "trust_signals": {
                                "author_socials_present": False,
                                "submitter_socials_present": False,
                                "evidence_links_count": 0,
                                "notes": "",
                            },
                            "risk_flags": ["ai_failed"],
                            "editor_checklist_hints": {},
                        }
                    ),
                    submission_id,
                ),
            )
