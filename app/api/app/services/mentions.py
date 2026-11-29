"""Stage 2 — mention / follow-up discovery (GDELT, Google News RSS, optional YouTube)."""

from __future__ import annotations

import json
import re
import xml.etree.ElementTree as ET
from typing import Any
from urllib.parse import quote_plus, urlparse

import httpx

from app.core.config import get_settings

UA = "JournalismMattersResearchBot/1.0 (+https://journalismmatters.world)"


def _excerpt(text: str, limit: int = 280) -> str:
    text = re.sub(r"\s+", " ", (text or "")).strip()
    return text if len(text) <= limit else text[: limit - 1].rstrip() + "…"


def _domain(url: str) -> str:
    try:
        return urlparse(url).netloc.replace("www.", "")
    except Exception:
        return ""


def _dedupe_key(url: str) -> str:
    return re.sub(r"[?#].*$", "", (url or "").strip().lower())


def search_gdelt(query: str, *, max_records: int = 8) -> list[dict[str, Any]]:
    """GDELT DOC 2.0 ArtList — free, no API key."""
    q = quote_plus(query[:180])
    url = (
        "https://api.gdeltproject.org/api/v2/doc/doc"
        f"?query={q}&mode=ArtList&format=json&maxrecords={max_records}&sort=datedesc"
    )
    out: list[dict[str, Any]] = []
    try:
        with httpx.Client(timeout=25.0, follow_redirects=True) as client:
            res = client.get(url, headers={"User-Agent": UA})
        if res.status_code >= 400:
            return out
        text = (res.text or "").strip()
        if not text or text[0] not in "{[":
            # GDELT sometimes returns plain-text errors / empty bodies
            return out
        try:
            data = res.json()
        except Exception:
            return out
        for art in data.get("articles") or []:
            link = (art.get("url") or "").strip()
            if not link:
                continue
            title = (art.get("title") or "").strip()
            source = (art.get("domain") or _domain(link)).strip()
            published = (art.get("seendate") or art.get("publishdate") or "").strip()
            # GDELT seendate looks like 20250530120000
            if re.fullmatch(r"\d{14}", published):
                published = f"{published[0:4]}-{published[4:6]}-{published[6:8]}"
            out.append(
                {
                    "kind": "mention",
                    "url": link,
                    "title": title or source or link,
                    "excerpt": _excerpt(title),
                    "source_label": source,
                    "published_label": published,
                    "meta": {
                        "provider": "gdelt",
                        "language": art.get("language"),
                        "raw_seendate": art.get("seendate"),
                    },
                    "status": "ready",
                }
            )
    except Exception as err:
        print("[mentions] GDELT failed:", err)
    return out


def search_google_news_rss(query: str, *, max_records: int = 8) -> list[dict[str, Any]]:
    """Google News RSS search — no API key."""
    q = quote_plus(query[:180])
    url = f"https://news.google.com/rss/search?q={q}&hl=en-US&gl=US&ceid=US:en"
    out: list[dict[str, Any]] = []
    try:
        with httpx.Client(timeout=20.0, follow_redirects=True) as client:
            res = client.get(url, headers={"User-Agent": UA})
        if res.status_code >= 400:
            return out
        root = ET.fromstring(res.text)
        items = root.findall(".//item")
        for item in items[:max_records]:
            title = (item.findtext("title") or "").strip()
            link = (item.findtext("link") or "").strip()
            pub = (item.findtext("pubDate") or "").strip()
            source_el = item.find("source")
            source = (source_el.text if source_el is not None and source_el.text else _domain(link)).strip()
            desc = (item.findtext("description") or "").strip()
            desc = re.sub(r"<[^>]+>", "", desc)
            if not link:
                continue
            kind = "official" if any(
                x in (source or "").lower()
                for x in ("gov", "parliament", "congress", "senate", "assembly", "white house")
            ) else "mention"
            out.append(
                {
                    "kind": kind,
                    "url": link,
                    "title": title or source or link,
                    "excerpt": _excerpt(desc),
                    "source_label": source,
                    "published_label": pub,
                    "meta": {"provider": "google_news_rss"},
                    "status": "ready",
                }
            )
    except Exception as err:
        print("[mentions] Google News RSS failed:", err)
    return out


def search_youtube(query: str, *, max_records: int = 5) -> list[dict[str, Any]]:
    """YouTube Data API v3 — requires YOUTUBE_API_KEY."""
    settings = get_settings()
    key = (settings.youtube_api_key or "").strip()
    if not key:
        return []
    out: list[dict[str, Any]] = []
    try:
        params = {
            "part": "snippet",
            "q": query[:180],
            "type": "video",
            "maxResults": max_records,
            "order": "relevance",
            "key": key,
        }
        with httpx.Client(timeout=20.0) as client:
            res = client.get("https://www.googleapis.com/youtube/v3/search", params=params)
        if res.status_code >= 400:
            print("[mentions] YouTube HTTP", res.status_code, res.text[:200])
            return out
        data = res.json()
        for item in data.get("items") or []:
            vid = (item.get("id") or {}).get("videoId")
            sn = item.get("snippet") or {}
            if not vid:
                continue
            link = f"https://www.youtube.com/watch?v={vid}"
            out.append(
                {
                    "kind": "video",
                    "url": link,
                    "title": (sn.get("title") or "").strip() or link,
                    "excerpt": _excerpt(sn.get("description") or ""),
                    "source_label": (sn.get("channelTitle") or "YouTube").strip(),
                    "published_label": (sn.get("publishedAt") or "")[:10],
                    "meta": {"provider": "youtube", "video_id": vid},
                    "status": "ready",
                }
            )
    except Exception as err:
        print("[mentions] YouTube failed:", err)
    return out


def collect_mentions(
    *,
    story_title: str,
    outlet: str,
    story_url: str,
    exclude_urls: set[str] | None = None,
) -> list[dict[str, Any]]:
    settings = get_settings()
    max_m = max(1, min(20, settings.research_max_mentions))
    max_v = max(0, min(10, settings.research_max_videos))

    # Prefer a specific query that finds follow-ups / impact coverage.
    base = f'"{story_title}"' if story_title else ""
    if outlet:
        base = f"{base} {outlet}".strip()
    impact_q = f"{base} (reform OR legislation OR investigation OR resign OR impact)".strip()
    query = impact_q if len(impact_q) > 12 else (story_title or outlet or _domain(story_url))

    seen = {_dedupe_key(u) for u in (exclude_urls or set()) if u}
    if story_url:
        seen.add(_dedupe_key(story_url))

    combined: list[dict[str, Any]] = []
    for batch in (
        search_gdelt(query, max_records=max_m),
        search_google_news_rss(query, max_records=max_m),
        search_youtube(f"{story_title} {outlet}".strip(), max_records=max_v) if max_v else [],
    ):
        for item in batch:
            key = _dedupe_key(item["url"])
            if not key or key in seen:
                continue
            seen.add(key)
            combined.append(item)

    # Prefer official + video, then mentions; cap total.
    weight = {"official": 0, "video": 1, "mention": 2}
    combined.sort(key=lambda x: weight.get(x["kind"], 9))
    return combined[: max_m + max_v]
