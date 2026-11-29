from __future__ import annotations

import base64
import re
import time
from pathlib import Path

from app.core.config import get_settings

MAX_BYTES = 900_000
ALLOWED = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
}


def save_avatar_from_data_url(user_id: int, data_url: str) -> str:
    match = re.match(
        r"^data:(image/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$",
        data_url.strip(),
    )
    if not match:
        raise ValueError("Avatar must be a JPEG, PNG, or WebP image")
    mime, b64 = match.group(1), match.group(2)
    ext = ALLOWED.get(mime)
    if not ext:
        raise ValueError("Unsupported image type")
    raw = base64.b64decode(b64)
    if len(raw) < 32:
        raise ValueError("Avatar file is empty")
    if len(raw) > MAX_BYTES:
        raise ValueError("Avatar must be under 900KB")
    if mime == "image/jpeg" and not (raw[0] == 0xFF and raw[1] == 0xD8):
        raise ValueError("Invalid JPEG data")
    if mime == "image/png" and raw[:8] != bytes.fromhex("89504e470d0a1a0a"):
        raise ValueError("Invalid PNG data")
    if mime == "image/webp" and raw[:4] != b"RIFF":
        raise ValueError("Invalid WebP data")

    avatars = get_settings().uploads_dir / "avatars"
    avatars.mkdir(parents=True, exist_ok=True)
    filename = f"{user_id}-{int(time.time() * 1000)}.{ext}"
    (avatars / filename).write_bytes(raw)
    return f"/uploads/avatars/{filename}"


def delete_avatar_file(avatar_url: str | None) -> None:
    if not avatar_url or not avatar_url.startswith("/uploads/avatars/"):
        return
    filename = Path(avatar_url).name
    if not filename or ".." in filename:
        return
    path = get_settings().uploads_dir / "avatars" / filename
    try:
        if path.exists():
            path.unlink()
    except OSError:
        pass
