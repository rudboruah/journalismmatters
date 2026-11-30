"""Fetch and extract readable text from a personal/author website (deepsys-style)."""

from __future__ import annotations

from urllib.parse import urlparse

import httpx
from bs4 import BeautifulSoup

# Browser-like headers — many publishers (Guardian, etc.) return 403 to thin bot UAs.
FETCH_HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
        "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
    ),
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
    "Accept-Language": "en-GB,en;q=0.9",
    "Cache-Control": "no-cache",
    "Sec-Fetch-Dest": "document",
    "Sec-Fetch-Mode": "navigate",
    "Sec-Fetch-Site": "none",
    "Sec-Fetch-User": "?1",
    "Upgrade-Insecure-Requests": "1",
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
    for tag in soup(["script", "style", "nav", "footer", "header", "noscript", "svg", "aside"]):
        tag.decompose()
    # Prefer main/article when present (publisher profile pages).
    root = soup.find("main") or soup.find("article") or soup.body or soup
    text = root.get_text(" ")
    lines = (line.strip() for line in text.splitlines())
    chunks = (phrase.strip() for line in lines for phrase in line.split("  "))
    cleaned = " ".join(chunk for chunk in chunks if chunk)
    if len(cleaned) > max_length:
        cleaned = cleaned[:max_length].rstrip() + "… [Content truncated]"
    return cleaned


def scrape_website(url: str) -> tuple[str, str]:
    """
    Return (text, error).
    text is a plain-text excerpt for LLM analysis; error is empty on success.
    """
    normalized = normalize_website_url(url)
    if not normalized:
        return "", "Invalid website URL"
    try:
        with httpx.Client(timeout=30.0, follow_redirects=True, headers=FETCH_HEADERS) as client:
            res = client.get(normalized)
        if res.status_code >= 400:
            print(f"[website] HTTP {res.status_code} for {normalized}")
            if res.status_code in (401, 403, 429):
                return (
                    "",
                    f"Website blocked automated fetch (HTTP {res.status_code}). "
                    f"Publisher profile pages often deny bots — open the URL manually.",
                )
            return "", f"Website fetch failed (HTTP {res.status_code})"
        text = extract_text_from_html(res.text)
        if len(text.strip()) < 40:
            return (
                "",
                "Website returned almost no readable text (empty page, JS-only, or blocked shell).",
            )
        return f"Website: {normalized}\n\n{text}", ""
    except Exception as err:
        print(f"[website] scrape failed {normalized}: {err}")
        return "", f"Website fetch error: {err}"
