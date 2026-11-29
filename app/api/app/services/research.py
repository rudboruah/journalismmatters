"""Multi-stage research pipeline: link dossier → mentions → LLM briefing."""

from __future__ import annotations

import json
import re
import threading
from typing import Any
from urllib.parse import urlparse

import httpx
from bs4 import BeautifulSoup

from app.db.database import get_db

UA = "JournalismMattersResearchBot/1.0 (+https://journalismmatters.world)"


def _excerpt(text: str, limit: int = 280) -> str:
    text = re.sub(r"\s+", " ", (text or "")).strip()
    return text if len(text) <= limit else text[: limit - 1].rstrip() + "…"


def _set_progress(conn, submission_id: int, *, status: str, stage: str) -> None:
    conn.execute(
        """
        UPDATE submissions
        SET research_status = ?, research_stage = ?, updated_at = datetime('now')
        WHERE id = ?
        """,
        (status, stage, submission_id),
    )


def _start_job(conn, submission_id: int, stage: str) -> int:
    cur = conn.execute(
        """
        INSERT INTO research_jobs (submission_id, stage, status, started_at)
        VALUES (?, ?, 'running', datetime('now'))
        """,
        (submission_id, stage),
    )
    return int(cur.lastrowid)


def _finish_job(conn, job_id: int, status: str, error: str = "") -> None:
    conn.execute(
        """
        UPDATE research_jobs
        SET status = ?, finished_at = datetime('now'), error = ?
        WHERE id = ?
        """,
        (status, error, job_id),
    )


def _insert_artifact(conn, submission_id: int, job_id: int, art: dict[str, Any]) -> None:
    meta = art.get("meta_json")
    if meta is None:
        meta = json.dumps(art.get("meta") or {})
    conn.execute(
        """
        INSERT INTO research_artifacts
          (submission_id, job_id, kind, url, title, excerpt, source_label, published_label, meta_json, status)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            submission_id,
            job_id,
            art["kind"],
            art.get("url") or "",
            art.get("title") or "",
            art.get("excerpt") or "",
            art.get("source_label") or "",
            art.get("published_label") or "",
            meta if isinstance(meta, str) else json.dumps(meta),
            art.get("status") or "ready",
        ),
    )


def fetch_link_artifact(url: str) -> dict[str, Any]:
    meta: dict[str, Any] = {"final_url": url, "stage": "link_dossier"}
    title = ""
    excerpt = ""
    source_label = urlparse(url).netloc.replace("www.", "")
    published_label = ""
    status = "ready"
    try:
        with httpx.Client(timeout=20.0, follow_redirects=True) as client:
            res = client.get(url, headers={"User-Agent": UA})
        meta["status_code"] = res.status_code
        meta["final_url"] = str(res.url)
        if res.status_code >= 400:
            status = "failed"
            excerpt = f"Fetch failed with HTTP {res.status_code}"
        else:
            soup = BeautifulSoup(res.text, "lxml")
            for tag in soup(["script", "style", "noscript"]):
                tag.decompose()
            og = soup.find("meta", property="og:title")
            title_tag = soup.find("title")
            title = (og.get("content") if og and og.get("content") else None) or (
                title_tag.get_text(strip=True) if title_tag else ""
            )
            desc = soup.find("meta", attrs={"name": "description"}) or soup.find(
                "meta", property="og:description"
            )
            if desc and desc.get("content"):
                excerpt = _excerpt(desc["content"])
            else:
                p = soup.find("p")
                excerpt = _excerpt(p.get_text(" ", strip=True) if p else "")
            author = soup.find("meta", attrs={"name": "author"})
            if author and author.get("content"):
                meta["author"] = author["content"]
            pub = soup.find("meta", property="article:published_time") or soup.find("time")
            if pub:
                published_label = pub.get("content") or pub.get("datetime") or pub.get_text(strip=True)
            source_label = urlparse(str(res.url)).netloc.replace("www.", "")
    except Exception as err:
        status = "failed"
        excerpt = str(err)[:280]
        meta["error"] = str(err)

    return {
        "kind": "other",
        "url": url,
        "title": title or source_label or url,
        "excerpt": excerpt,
        "source_label": source_label,
        "published_label": published_label or "",
        "meta": meta,
        "status": status,
    }


def run_link_dossier(conn, submission_id: int, row: dict[str, Any]) -> str:
    job_id = _start_job(conn, submission_id, "link_dossier")
    _set_progress(conn, submission_id, status="running", stage="link_dossier")
    conn.commit()

    urls: list[tuple[str, str]] = []
    if row.get("story_url"):
        urls.append(("original_story", row["story_url"]))
    try:
        evidence = json.loads(row.get("evidence_urls") or "[]")
    except Exception:
        evidence = []
    for u in evidence:
        if isinstance(u, str) and u.strip():
            urls.append(("evidence", u.strip()))

    if not urls:
        _finish_job(conn, job_id, "ready", "No URLs to fetch")
        return "ready"

    failed = 0
    for kind, url in urls:
        art = fetch_link_artifact(url)
        art["kind"] = kind
        if art["status"] == "failed":
            failed += 1
        _insert_artifact(conn, submission_id, job_id, art)

    final = "failed" if failed and failed == len(urls) else "ready"
    _finish_job(
        conn,
        job_id,
        final,
        "All link fetches failed" if final == "failed" else "",
    )
    return final


def run_mentions_stage(conn, submission_id: int, row: dict[str, Any]) -> str:
    from app.services.mentions import collect_mentions

    job_id = _start_job(conn, submission_id, "mentions")
    _set_progress(conn, submission_id, status="running", stage="mentions")
    conn.commit()

    existing = {
        r["url"]
        for r in conn.execute(
            "SELECT url FROM research_artifacts WHERE submission_id = ?",
            (submission_id,),
        ).fetchall()
    }

    try:
        items = collect_mentions(
            story_title=row.get("story_title") or "",
            outlet=row.get("outlet") or "",
            story_url=row.get("story_url") or "",
            exclude_urls=existing,
        )
    except Exception as err:
        print("[research] mentions stage failed:", err)
        _finish_job(conn, job_id, "failed", str(err)[:500])
        return "failed"

    for item in items:
        _insert_artifact(conn, submission_id, job_id, item)

    # Empty mentions is still a successful stage (APIs may return nothing).
    _finish_job(conn, job_id, "ready", "" if items else "No external mentions found")
    return "ready"


def run_briefing_stage(conn, submission_id: int) -> str:
    """Stage 4 — re-run LLM analysis with research artifacts as context."""
    from app.services.submission_analysis import analyze_submission

    job_id = _start_job(conn, submission_id, "briefing")
    _set_progress(conn, submission_id, status="running", stage="briefing")
    # Commit progress before long LLM call (connection may be held).
    conn.commit()

    try:
        analyze_submission(submission_id, use_research_artifacts=True)
        # Summarize for the research rail as an "other" artifact card.
        row = conn.execute(
            "SELECT ai_status, ai_analysis FROM submissions WHERE id = ?",
            (submission_id,),
        ).fetchone()
        analysis = {}
        if row and row["ai_analysis"]:
            try:
                analysis = json.loads(row["ai_analysis"])
            except Exception:
                analysis = {}
        title = "Editorial research briefing"
        excerpt = (analysis.get("rationale") or "").strip()
        if not excerpt:
            excerpt = "AI briefing updated with link dossier and mention context."
        _insert_artifact(
            conn,
            submission_id,
            job_id,
            {
                "kind": "other",
                "url": "",
                "title": title,
                "excerpt": _excerpt(excerpt, 400),
                "source_label": "LLM briefing",
                "published_label": "",
                "meta": {
                    "stage": "briefing",
                    "case_type": analysis.get("case_type"),
                    "confidence": analysis.get("confidence"),
                    "ai_status": row["ai_status"] if row else None,
                },
                "status": "ready" if (row and row["ai_status"] in ("ready", "skipped")) else "failed",
            },
        )
        # Briefing stage succeeds if we produced a card; AI failure is reflected on ai_status.
        ai_ok = bool(row and row["ai_status"] in ("ready", "skipped"))
        _finish_job(
            conn,
            job_id,
            "ready",
            "" if ai_ok else f"AI status={(row['ai_status'] if row else 'missing')}",
        )
        return "ready"
    except Exception as err:
        print("[research] briefing stage failed:", err)
        _finish_job(conn, job_id, "failed", str(err)[:500])
        return "failed"


def run_research_pipeline(submission_id: int) -> None:
    with get_db() as conn:
        row = conn.execute("SELECT * FROM submissions WHERE id = ?", (submission_id,)).fetchone()
        if not row:
            return
        row = dict(row)
        _set_progress(conn, submission_id, status="running", stage="link_dossier")

    # Each stage uses its own connection so long HTTP/LLM work doesn't hold locks.
    with get_db() as conn:
        row = dict(
            conn.execute("SELECT * FROM submissions WHERE id = ?", (submission_id,)).fetchone() or {}
        )
        if not row:
            return
        link_status = run_link_dossier(conn, submission_id, row)

    with get_db() as conn:
        row = dict(
            conn.execute("SELECT * FROM submissions WHERE id = ?", (submission_id,)).fetchone() or {}
        )
        if not row:
            return
        mentions_status = run_mentions_stage(conn, submission_id, row)

    with get_db() as conn:
        briefing_status = run_briefing_stage(conn, submission_id)

    final = "ready"
    if link_status == "failed" and mentions_status == "failed" and briefing_status == "failed":
        final = "failed"
    elif link_status == "failed" and mentions_status != "ready":
        # Soft-fail: still mark ready if we got anything usable later
        with get_db() as conn:
            count = conn.execute(
                "SELECT COUNT(*) AS c FROM research_artifacts WHERE submission_id = ? AND status = 'ready'",
                (submission_id,),
            ).fetchone()["c"]
        final = "ready" if count else "failed"

    with get_db() as conn:
        _set_progress(conn, submission_id, status=final, stage="complete" if final == "ready" else "failed")


def enqueue_research(submission_id: int) -> None:
    """Enqueue full pipeline via RQ, or run inline in a background thread."""
    with get_db() as conn:
        _set_progress(conn, submission_id, status="queued", stage="queued")

    try:
        from app.workers.queue import enqueue
        from app.workers.tasks import run_research_pipeline_job

        enqueue(run_research_pipeline_job, submission_id)
    except Exception as err:
        print("[research] queue unavailable, running inline:", err)
        threading.Thread(target=run_research_pipeline, args=(submission_id,), daemon=True).start()


# Back-compat aliases used by older call sites / workers
def run_link_dossier_only(submission_id: int) -> None:
    with get_db() as conn:
        row = conn.execute("SELECT * FROM submissions WHERE id = ?", (submission_id,)).fetchone()
        if not row:
            return
        status = run_link_dossier(conn, submission_id, dict(row))
        _set_progress(conn, submission_id, status=status, stage="link_dossier")


def enqueue_link_dossier(submission_id: int) -> None:
    enqueue_research(submission_id)
