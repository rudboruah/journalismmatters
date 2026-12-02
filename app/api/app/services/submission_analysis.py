from __future__ import annotations

import json
import re
from typing import Any

from app.core.constants import CASE_TYPES
from app.db.database import get_db
from app.services.llm import chat_completion, llm_configured
from app.services.prompts import fill_prompt, load_prompt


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
        meta = a.get("meta") or {}
        block = (
            f"{i}. [{a.get('kind')}] {a.get('title') or '—'}\n"
            f"   source: {a.get('source_label') or '—'} | published: {a.get('published_label') or '—'}\n"
            f"   url: {a.get('url') or '—'}\n"
            f"   excerpt: {a.get('excerpt') or '—'}"
        )
        if meta.get("stage") == "distillation" and isinstance(meta.get("analysis"), dict):
            analysis = meta["analysis"]
            layer = meta.get("layer") or "layer"
            block += f"\n   distillation.{layer}: {analysis.get('summary') or '—'}"
            if layer == "residue":
                held = analysis.get("held") or []
                contested = analysis.get("contested") or []
                if held:
                    block += f"\n   held: {'; '.join(str(x) for x in held[:6])}"
                if contested:
                    block += f"\n   contested: {'; '.join(str(x) for x in contested[:6])}"
                if analysis.get("argument"):
                    block += f"\n   argument: {analysis.get('argument')}"
        elif meta.get("stage") == "due_diligence" and isinstance(meta.get("analysis"), dict):
            analysis = meta["analysis"]
            block += (
                f"\n   due_diligence: role={analysis.get('subject_role') or meta.get('role')} "
                f"platform={analysis.get('platform') or meta.get('platform')} "
                f"identity_confidence={analysis.get('identity_confidence')}\n"
                f"   summary: {analysis.get('summary') or '—'}"
            )
            risks = analysis.get("conflict_or_risk_flags") or []
            if risks:
                block += f"\n   risks: {'; '.join(str(r) for r in risks[:6])}"
        lines.append(block)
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
                    "author_socials_present": bool(
                        row.get("author_linkedin") or row.get("author_twitter") or row.get("author_website")
                    ),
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

        artifact_block = (
            _format_artifacts(artifacts) if use_research_artifacts else "Not included in this pass."
        )
        system_prompt = load_prompt("submission_analysis", "system.txt")
        user_prompt = fill_prompt(
            load_prompt("submission_analysis", "user.txt"),
            {
                "story_title": str(row.get("story_title") or "—"),
                "story_url": str(row.get("story_url") or "—"),
                "outlet": str(row.get("outlet") or "—"),
                "country": str(row.get("country") or "—"),
                "theme": str(row.get("theme") or "—"),
                "published_label": str(row.get("published_label") or "—"),
                "author_name": str(row.get("author_name") or "—"),
                "author_linkedin": str(row.get("author_linkedin") or "—"),
                "author_twitter": str(row.get("author_twitter") or "—"),
                "author_website": str(row.get("author_website") or "—"),
                "submitter_name": str(row.get("submitter_name") or "—"),
                "submitter_role": str(row.get("submitter_role") or "—"),
                "relationship_to_story": str(row.get("relationship_to_story") or "—"),
                "claimed_case_type": str(row.get("claimed_case_type") or "unclear"),
                "witness_summary": str(row.get("witness_summary") or "—"),
                "impact_summary": str(row.get("impact_summary") or "—"),
                "evidence_urls": " | ".join(evidence) if evidence else "—",
                "notes": str(row.get("notes") or "—"),
                "research_artifacts": artifact_block,
            },
        )

    try:
        raw = chat_completion(
            [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_prompt},
            ],
            temperature=0.15,
            json_mode=True,
        )
        analysis = _parse_analysis(raw)
        analysis["trust_signals"]["author_socials_present"] = bool(
            row.get("author_linkedin") or row.get("author_twitter") or row.get("author_website")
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
