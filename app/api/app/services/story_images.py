"""Story hero image uploads (admin-managed) and remote article image ingest."""

from __future__ import annotations

import base64
import re
import time
from pathlib import Path

import httpx

from app.core.config import get_settings

MAX_BYTES = 1_800_000
ALLOWED = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
}
CONTENT_TYPE_EXT = {
    "image/jpeg": "jpg",
    "image/jpg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
}
# Prefer formats we store/serve; some CDNs (e.g. HRW/Drupal) negotiate AVIF otherwise.
FETCH_HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
        "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
    ),
    "Accept": "image/jpeg,image/png,image/webp,image/*;q=0.8,*/*;q=0.5",
}


def save_story_image_from_data_url(story_id: int, data_url: str) -> str:
    match = re.match(
        r"^data:(image/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$",
        data_url.strip(),
    )
    if not match:
        raise ValueError("Hero image must be a JPEG, PNG, or WebP")
    mime, b64 = match.group(1), match.group(2)
    ext = ALLOWED.get(mime)
    if not ext:
        raise ValueError("Unsupported image type")
    raw = base64.b64decode(b64)
    if len(raw) < 32:
        raise ValueError("Image file is empty")
    if len(raw) > MAX_BYTES:
        raise ValueError("Image must be under 1.8MB after compression")
    if mime == "image/jpeg" and not (raw[0] == 0xFF and raw[1] == 0xD8):
        raise ValueError("Invalid JPEG data")
    if mime == "image/png" and raw[:8] != bytes.fromhex("89504e470d0a1a0a"):
        raise ValueError("Invalid PNG data")
    if mime == "image/webp" and raw[:4] != b"RIFF":
        raise ValueError("Invalid WebP data")

    folder = get_settings().uploads_dir / "stories"
    folder.mkdir(parents=True, exist_ok=True)
    filename = f"{story_id}-{int(time.time() * 1000)}.{ext}"
    (folder / filename).write_bytes(raw)
    return f"/uploads/stories/{filename}"


def delete_story_image_file(image_url: str | None) -> None:
    if not image_url or not image_url.startswith("/uploads/stories/"):
        return
    filename = Path(image_url).name
    if not filename or ".." in filename:
        return
    path = get_settings().uploads_dir / "stories" / filename
    try:
        if path.exists():
            path.unlink()
    except OSError:
        pass


def _sniff_ext(raw: bytes, content_type: str | None = None) -> str | None:
    """Return jpg/png/webp from magic bytes (preferred) or content-type. Reject AVIF."""
    if len(raw) >= 12 and raw[4:8] == b"ftyp" and b"avif" in raw[8:16]:
        return None  # unsupported for storage
    if raw[0] == 0xFF and raw[1] == 0xD8:
        return "jpg"
    if raw[:8] == bytes.fromhex("89504e470d0a1a0a"):
        return "png"
    if raw[:4] == b"RIFF" and raw[8:12] == b"WEBP":
        return "webp"
    mime = (content_type or "").split(";")[0].strip().lower()
    return CONTENT_TYPE_EXT.get(mime)


def save_story_image_from_url(story_id: int, image_url: str) -> str | None:
    """Download a remote article image into /uploads/stories/. Returns local path or None."""
    url = (image_url or "").strip()
    if not url.startswith(("http://", "https://")):
        return None
    try:
        with httpx.Client(timeout=25.0, follow_redirects=True, headers=FETCH_HEADERS) as client:
            res = client.get(url)
        if res.status_code >= 400:
            return None
        raw = res.content
        if len(raw) < 32 or len(raw) > MAX_BYTES:
            return None
        ext = _sniff_ext(raw, res.headers.get("content-type"))
        if not ext:
            return None
        folder = get_settings().uploads_dir / "stories"
        folder.mkdir(parents=True, exist_ok=True)
        filename = f"{story_id}-{int(time.time() * 1000)}.{ext}"
        (folder / filename).write_bytes(raw)
        return f"/uploads/stories/{filename}"
    except Exception:
        return None
