"""Article distillation: parallel layer peels, then a residue the briefing can cite."""

from __future__ import annotations

import json
import logging
import re
import subprocess
from concurrent.futures import ThreadPoolExecutor, as_completed
from typing import Any

import httpx
from bs4 import BeautifulSoup

logger = logging.getLogger(__name__)

from app.db.database import get_db
from app.services.llm import chat_completion, llm_configured
from app.services.prompts import fill_prompt, load_prompt
from app.services.research import FETCH_HEADERS, _excerpt, _insert_artifact

MIN_ARTICLE_CHARS = 400
MAX_ARTICLE_CHARS = 14_000

WAVE_1 = ("frame", "language", "emotion", "voices", "selection")
WAVE_2 = ("house", "assumptions")

LAYER_LABELS = {
    "frame": "Frame",
    "language": "Language",
    "emotion": "Emotion",
    "voices": "Voices",
    "selection": "Selection",
    "house": "House",
    "assumptions": "Assumptions",
    "residue": "Residue",
}


def _parse_json(raw: str) -> dict[str, Any]:
    cleaned = re.sub(r"^```json\s*", "", raw.strip(), flags=re.I)
    cleaned = re.sub(r"^```\s*", "", cleaned)
    cleaned = re.sub(r"\s*```$", "", cleaned)
    data = json.loads(cleaned)
    return data if isinstance(data, dict) else {}


def _string_list(value: Any, limit: int = 6) -> list[str]:
    if isinstance(value, list):
        items = [str(x).strip() for x in value if str(x).strip()]
    elif value:
        items = [str(value).strip()]
    else:
        items = []
    return items[:limit]


def _lines(value: Any) -> list[dict[str, str]]:
    out: list[dict[str, str]] = []
    if not isinstance(value, list):
        return out
    for item in value[:6]:
        if isinstance(item, str) and item.strip():
            out.append({"text": item.strip(), "quote": "", "confidence": "medium"})
            continue
        if not isinstance(item, dict):
            continue
        text = str(item.get("text") or "").strip()
        if not text:
            continue
        conf = str(item.get("confidence") or "medium").strip().lower()
        if conf not in ("high", "medium", "low"):
            conf = "medium"
        out.append(
            {
                "text": text,
                "quote": str(item.get("quote") or "").strip(),
                "confidence": conf,
            }
        )
    return out


def _normalize_layer(name: str, data: dict[str, Any]) -> dict[str, Any]:
    feeling = str(data.get("feeling") or "").strip().lower()
    if feeling not in ("fear", "anger", "pity", "disgust", "pride", "hope", "flat"):
        feeling = ""
    whose = str(data.get("whose") or "").strip().lower()
    where = str(data.get("where") or "").strip().lower()
    return {
        "layer": name,
        "summary": str(data.get("summary") or "").strip(),
        "lines": _lines(data.get("lines")),
        "protagonist": str(data.get("protagonist") or "").strip(),
        "problem": str(data.get("problem") or "").strip(),
        "so_what": str(data.get("so_what") or "").strip(),
        "feeling": feeling,
        "whose": whose if whose in ("narrator", "quoted", "headline") else "",
        "where": where if where in ("headline", "lede", "body") else "",
        "substitute": str(data.get("substitute") or "").strip(),
        "quoted": _string_list(data.get("quoted")),
        "absent": _string_list(data.get("absent")),
        "foreground": _string_list(data.get("foreground")),
        "buried": _string_list(data.get("buried")),
        "unanswered": _string_list(data.get("unanswered")),
        "house_line": str(data.get("house_line") or "").strip(),
        "author_stake": str(data.get("author_stake") or "").strip(),
        "must_be_true": _string_list(data.get("must_be_true")),
        "competing_reading": str(data.get("competing_reading") or "").strip(),
        "held": _string_list(data.get("held"), 8),
        "contested": _string_list(data.get("contested"), 8),
        "argument": str(data.get("argument") or "").strip(),
    }


def _node_text(node) -> str:
    paragraphs = []
    for el in node.find_all(["h1", "h2", "p", "li"]):
        text = el.get_text(" ", strip=True)
        if len(text) < 40 and el.name == "p":
            continue
        if text:
            paragraphs.append(text)
    if not paragraphs:
        paragraphs = [node.get_text(" ", strip=True)]
    body = "\n\n".join(paragraphs)
    return re.sub(r"\n{3,}", "\n\n", body).strip()


def _html_to_article(html: str) -> str:
    """Pick the root that actually holds the story.

    Some publishers (HRW reports) put a short header in <article> and the
    report in .report-body inside <main>. The first root with enough text wins.
    """
    soup = BeautifulSoup(html, "lxml")
    for tag in soup(["script", "style", "nav", "footer", "noscript", "svg", "aside", "form"]):
        tag.decompose()
    roots = [
        soup.select_one(".report-body"),
        soup.select_one('[itemprop="articleBody"]'),
        soup.find("article"),
        soup.find("main"),
        soup.body,
    ]
    for node in roots:
        if node is None:
            continue
        body = _node_text(node)
        if len(body) >= MIN_ARTICLE_CHARS:
            if len(body) > MAX_ARTICLE_CHARS:
                body = body[:MAX_ARTICLE_CHARS].rstrip() + "\n\n[Article truncated for the peel.]"
            return body
    return ""


def _impersonate_html(url: str) -> tuple[int, str, str]:
    """Fetch with a browser TLS fingerprint. Fastly (the Guardian) 403s curl and httpx."""
    try:
        from curl_cffi import requests as curl_requests
    except ImportError:
        return 0, "", ""
    try:
        res = curl_requests.get(
            url,
            impersonate="chrome",
            timeout=25,
            allow_redirects=True,
            headers={
                "Accept": FETCH_HEADERS["Accept"],
                "Accept-Language": FETCH_HEADERS["Accept-Language"],
            },
        )
    except Exception as err:
        return 0, "", f"Could not fetch the article: {err}"
    return int(res.status_code), res.text or "", ""


def _curl_html(url: str) -> tuple[int, str, str]:
    """Fetch via curl. Some hosts (Pantheon) 403 Python TLS fingerprints and allow curl."""
    try:
        proc = subprocess.run(
            [
                "curl",
                "-sS",
                "-L",
                "--max-time",
                "25",
                "--proto",
                "=http,https",
                "-A",
                FETCH_HEADERS["User-Agent"],
                "-H",
                f"Accept: {FETCH_HEADERS['Accept']}",
                "-H",
                f"Accept-Language: {FETCH_HEADERS['Accept-Language']}",
                "-w",
                "\n%{http_code}",
                url,
            ],
            capture_output=True,
            timeout=30,
            check=False,
        )
    except (OSError, subprocess.TimeoutExpired) as err:
        return 0, "", f"Could not fetch the article: {err}"
    if proc.returncode != 0:
        err = proc.stderr.decode("utf-8", errors="replace").strip()
        return 0, "", f"Could not fetch the article: {err or 'curl failed'}"
    body, _, code = proc.stdout.rpartition(b"\n")
    try:
        status = int((code or b"0").strip() or b"0")
    except ValueError:
        status = 0
    return status, body.decode("utf-8", errors="replace"), ""


def _fetch_html(url: str) -> tuple[str, str]:
    """Return (html, error). On a bot block, retry with a browser client, then curl."""
    blocked = 0
    transport_err = ""
    try:
        with httpx.Client(timeout=25.0, follow_redirects=True, headers=FETCH_HEADERS) as client:
            res = client.get(url)
        if res.status_code < 400 and res.text.strip():
            return res.text, ""
        if res.status_code in (401, 403, 429):
            blocked = res.status_code
        elif res.status_code >= 400:
            return "", f"Article fetch failed (HTTP {res.status_code}). The peel was skipped."
    except Exception as err:
        transport_err = str(err)

    if blocked or transport_err:
        logger.info("Article fetch blocked or failed (%s); retrying with a browser client", blocked or transport_err)
    status, html, imp_err = _impersonate_html(url)
    if html.strip() and 0 < status < 400:
        return html, ""
    if status in (401, 403, 429):
        blocked = status

    status, html, curl_err = _curl_html(url)
    if html.strip() and 0 < status < 400:
        return html, ""
    code = status or blocked
    if code in (401, 403, 429):
        return "", (
            f"Publisher blocked the article fetch (HTTP {code}). "
            "The peel needs the story text, so it was skipped."
        )
    if status >= 400:
        return "", f"Article fetch failed (HTTP {status}). The peel was skipped."
    if imp_err:
        return "", imp_err
    if curl_err:
        return "", curl_err
    if transport_err:
        return "", f"Could not fetch the article: {transport_err}"
    return "", "Could not fetch the article. The peel was skipped."


def fetch_article_text(url: str) -> tuple[str, str]:
    """Return (text, error). Empty text means the peel should not run."""
    target = (url or "").strip()
    if not target.startswith(("http://", "https://")):
        return "", "No original story URL to peel."
    html, err = _fetch_html(target)
    if not html:
        return "", err
    body = _html_to_article(html)
    if len(body) < MIN_ARTICLE_CHARS:
        return "", "Article text was too short to peel (empty page, paywall shell, or blocked fetch)."
    return body, ""


def _call_layer(name: str, values: dict[str, str]) -> dict[str, Any]:
    system = load_prompt("distillation", "system.txt")
    user = fill_prompt(load_prompt("distillation", f"{name}.txt"), values)
    raw = chat_completion(
        [
            {"role": "system", "content": system},
            {"role": "user", "content": user},
        ],
        temperature=0.1,
        json_mode=True,
    )
    return _normalize_layer(name, _parse_json(raw))


def _run_wave(names: tuple[str, ...], values: dict[str, str]) -> dict[str, dict[str, Any] | str]:
    results: dict[str, dict[str, Any] | str] = {}
    with ThreadPoolExecutor(max_workers=len(names)) as pool:
        futures = {pool.submit(_call_layer, name, values): name for name in names}
        for future in as_completed(futures):
            name = futures[future]
            try:
                results[name] = future.result()
            except Exception as err:
                print(f"[distillation] {name} failed: {err}")
                results[name] = str(err)[:400]
    return results


def _compact(layers: dict[str, Any]) -> str:
    packed = {}
    for name, value in layers.items():
        if isinstance(value, dict):
            packed[name] = {
                "summary": value.get("summary"),
                "lines": value.get("lines"),
                "feeling": value.get("feeling") or None,
                "house_line": value.get("house_line") or None,
                "author_stake": value.get("author_stake") or None,
                "must_be_true": value.get("must_be_true") or None,
                "competing_reading": value.get("competing_reading") or None,
                "unanswered": value.get("unanswered") or None,
            }
        else:
            packed[name] = {"error": value}
    return json.dumps(packed, ensure_ascii=False, indent=2)


def _context_block(conn, submission_id: int) -> str:
    rows = conn.execute(
        """
        SELECT kind, title, excerpt, source_label, meta_json, status
        FROM research_artifacts
        WHERE submission_id = ? AND status = 'ready'
        ORDER BY id ASC
        LIMIT 24
        """,
        (submission_id,),
    ).fetchall()
    lines = []
    for row in rows:
        try:
            meta = json.loads(row["meta_json"] or "{}")
        except Exception:
            meta = {}
        if meta.get("stage") in ("distillation", "briefing"):
            continue
        bit = f"- [{row['kind']}] {row['title'] or row['source_label']}: {_excerpt(row['excerpt'] or '', 220)}"
        analysis = meta.get("analysis") if isinstance(meta, dict) else None
        if isinstance(analysis, dict) and analysis.get("summary"):
            bit += f" Diligence: {analysis.get('summary')}"
        lines.append(bit)
    return "\n".join(lines) if lines else "None."


def _artifact(name: str, payload: dict[str, Any] | str, *, story_url: str) -> dict[str, Any]:
    label = LAYER_LABELS.get(name, name)
    if isinstance(payload, str):
        return {
            "kind": "other",
            "url": story_url,
            "title": f"Distillation · {label}",
            "excerpt": payload,
            "source_label": "Distillation",
            "published_label": "",
            "meta": {"stage": "distillation", "layer": name, "error": payload},
            "status": "failed",
        }
    summary = payload.get("summary") or payload.get("argument") or label
    return {
        "kind": "other",
        "url": story_url,
        "title": f"Distillation · {label}",
        "excerpt": _excerpt(str(summary), 500),
        "source_label": "Distillation",
        "published_label": "",
        "meta": {"stage": "distillation", "layer": name, "analysis": payload},
        "status": "ready",
    }


def _nomination_claims(row: dict[str, Any]) -> str:
    return "\n".join(
        [
            f"Title: {row.get('story_title') or '—'}",
            f"Bearing witness: {row.get('witness_summary') or '—'}",
            f"What changed: {row.get('impact_summary') or '—'}",
            f"Claimed case type: {row.get('claimed_case_type') or 'unclear'}",
        ]
    )


def run_distillation(
    conn,
    submission_id: int,
    row: dict[str, Any],
    job_id: int,
    *,
    editor_note: str = "",
    residue_only: bool = False,
) -> str:
    """Run the peel. Returns ready, skipped, or failed."""
    if not llm_configured():
        _insert_artifact(
            conn,
            submission_id,
            job_id,
            _artifact("residue", "Distillation skipped: no LLM API key configured.", story_url=row.get("story_url") or ""),
        )
        return "skipped"

    story_url = str(row.get("story_url") or "")
    article, fetch_err = fetch_article_text(story_url)
    if not article:
        _insert_artifact(
            conn,
            submission_id,
            job_id,
            _artifact("residue", fetch_err, story_url=story_url),
        )
        return "skipped"

    base = {
        "article_text": article,
        "outlet": str(row.get("outlet") or "—"),
        "author_name": str(row.get("author_name") or "—"),
        "nomination_claims": _nomination_claims(row),
        "editor_note": (editor_note or "").strip() or "None.",
    }

    layers: dict[str, Any] = {}
    if residue_only:
        existing = conn.execute(
            """
            SELECT meta_json FROM research_artifacts
            WHERE submission_id = ? AND status = 'ready'
            ORDER BY id ASC
            """,
            (submission_id,),
        ).fetchall()
        for item in existing:
            try:
                meta = json.loads(item["meta_json"] or "{}")
            except Exception:
                continue
            if meta.get("stage") == "distillation" and meta.get("layer") not in ("residue", None):
                if isinstance(meta.get("analysis"), dict):
                    layers[str(meta["layer"])] = meta["analysis"]
        if not layers:
            return "failed"
    else:
        wave1 = _run_wave(WAVE_1, base)
        layers.update(wave1)
        prior = _compact({k: v for k, v in layers.items() if k in WAVE_1})
        wave2_values = {
            **base,
            "prior_layers": prior,
            "context": _context_block(conn, submission_id),
        }
        wave2 = _run_wave(WAVE_2, wave2_values)
        layers.update(wave2)

    residue_values = {
        **base,
        "layers_json": _compact(layers),
    }
    try:
        residue = _call_layer("residue", residue_values)
        layers["residue"] = residue
    except Exception as err:
        print(f"[distillation] residue failed: {err}")
        layers["residue"] = str(err)[:400]

    if residue_only:
        if not isinstance(layers.get("residue"), dict):
            return "failed"
        conn.execute(
            """
            DELETE FROM research_artifacts
            WHERE submission_id = ?
              AND json_extract(meta_json, '$.stage') = 'distillation'
              AND json_extract(meta_json, '$.layer') = 'residue'
            """,
            (submission_id,),
        )
        _insert_artifact(conn, submission_id, job_id, _artifact("residue", layers["residue"], story_url=story_url))
        return "ready"

    preview = article
    for name in (*WAVE_1, *WAVE_2, "residue"):
        art = _artifact(name, layers.get(name, "Missing layer."), story_url=story_url)
        if name == "frame" and isinstance(art.get("meta"), dict):
            art["meta"]["article_preview"] = preview
        _insert_artifact(conn, submission_id, job_id, art)

    ready = sum(1 for name in layers if isinstance(layers[name], dict))
    return "ready" if ready else "failed"


def rerun_residue(submission_id: int, *, editor_note: str, user_id: int) -> None:
    with get_db() as conn:
        row = conn.execute("SELECT * FROM submissions WHERE id = ?", (submission_id,)).fetchone()
        if not row:
            raise LookupError("Submission not found")
        from app.services.research import _finish_job, _start_job

        job_id = _start_job(conn, submission_id, "distillation")
        status = run_distillation(
            conn,
            submission_id,
            dict(row),
            job_id,
            editor_note=editor_note,
            residue_only=True,
        )
        _finish_job(conn, job_id, "ready" if status == "ready" else "failed", "" if status == "ready" else status)
        conn.execute(
            "INSERT INTO submission_notes (submission_id, user_id, body) VALUES (?, ?, ?)",
            (
                submission_id,
                user_id,
                f"Challenged distillation residue. {editor_note.strip()[:500]}",
            ),
        )
