"""Fetch and extract readable text from a personal/author website (deepsys-style)."""

from __future__ import annotations

from urllib.parse import urlparse

import httpx
from bs4 import BeautifulSoup

FETCH_HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
        "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
    ),
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "en-US,en;q=0.9",
}


def normalize_website_url(value: str) -> str:
    v = (value or "").strip()
    if not v:
        return ""
    if not v.startswith(("http://", "https://")):
        v = f"https://{v}"
    try:
        parsed = urlparse(v)
        if not parsed.hostname:
            return ""
        return v.rstrip("/")
    except Exception:
        return ""


def extract_text_from_html(html_content: str, *, max_length: int = 5000) -> str:
    soup = BeautifulSoup(html_content, "html.parser")
    for tag in soup(["script", "style", "nav", "footer", "header", "noscript", "svg"]):
        tag.decompose()
    text = soup.get_text(" ")
    lines = (line.strip() for line in text.splitlines())
    chunks = (phrase.strip() for line in lines for phrase in line.split("  "))
    cleaned = " ".join(chunk for chunk in chunks if chunk)
    if len(cleaned) > max_length:
        cleaned = cleaned[:max_length].rstrip() + "… [Content truncated]"
    return cleaned


def scrape_website(url: str) -> str:
    """Return plain-text excerpt for LLM analysis, or empty string on failure."""
    normalized = normalize_website_url(url)
    if not normalized:
        return ""
    try:
        with httpx.Client(timeout=30.0, follow_redirects=True, headers=FETCH_HEADERS) as client:
            res = client.get(normalized)
        if res.status_code >= 400:
            print(f"[website] HTTP {res.status_code} for {normalized}")
            return ""
        text = extract_text_from_html(res.text)
        if not text:
            return ""
        return f"Website: {normalized}\n\n{text}"
    except Exception as err:
        print(f"[website] scrape failed {normalized}: {err}")
        return ""
