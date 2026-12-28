"""Checks uploads by their contents. The name and type a browser sends are only claims."""

import hashlib
import io
import re
import uuid
import warnings
from dataclasses import dataclass
from pathlib import PurePosixPath

from PIL import Image

from app.core.exceptions import Invalid

MAX_FILES = 5
MAX_BYTES = 5 * 1024 * 1024
MAX_PIXELS = 50_000_000
_IMAGE_TYPES = {"JPEG": ("image/jpeg", "jpg"), "PNG": ("image/png", "png"), "WEBP": ("image/webp", "webp")}
_EXTENSIONS = {"image/jpeg": {"jpg", "jpeg"}, "image/png": {"png"}, "image/webp": {"webp"}, "application/pdf": {"pdf"}}


@dataclass(frozen=True)
class CheckedFile:
    file_name: str
    mime_type: str
    data: bytes
    sha256: str
    storage_key: str


def safe_name(name: str | None) -> str:
    """The name shown to people. It is never used as a path."""
    base = (name or "").replace("\\", "/").rsplit("/", 1)[-1]
    base = re.sub(r"[\x00-\x1f\x7f<>:\"|?*\u200e\u200f\u202a-\u202e\u2066-\u2069]", "", base).strip(" .")
    stem, dot, ext = base.rpartition(".")
    if not dot:
        return base[:150] or "file"
    return f"{stem[: 149 - len(ext)] or 'file'}.{ext}" if len(ext) <= 10 else base[:150]


def _detect(data: bytes) -> tuple[str, str] | None:
    if data.startswith(b"%PDF-"):
        return ("application/pdf", "pdf") if b"%%EOF" in data[-2048:] else None
    try:
        with warnings.catch_warnings():
            warnings.simplefilter("error", Image.DecompressionBombWarning)
            with Image.open(io.BytesIO(data), formats=list(_IMAGE_TYPES)) as image:
                if image.width * image.height > MAX_PIXELS:
                    return None
                found = _IMAGE_TYPES[image.format]
                image.verify()
                return found
    except Exception:  # Pillow raises many types for damaged files. All mean "not a usable image".
        return None


def check_file(name: str | None, claimed_type: str | None, data: bytes) -> CheckedFile:
    shown = safe_name(name)
    if (claimed_type or "").split(";")[0].strip().lower() not in _EXTENSIONS:
        raise Invalid(f"{shown}: only JPG, PNG, WebP or PDF files are accepted.", "attachments")
    if len(data) > MAX_BYTES:
        raise Invalid(f"{shown} is larger than 5 MB.", "attachments")
    if not data:
        raise Invalid(f"{shown} is empty.", "attachments")
    found = _detect(data)
    extension = PurePosixPath(shown).suffix.lstrip(".").lower()
    if not found or found[0] != claimed_type.split(";")[0].strip().lower() or extension not in _EXTENSIONS[found[0]]:
        raise Invalid(f"{shown}: the contents do not match a JPG, PNG, WebP or PDF file of that name.", "attachments")
    return CheckedFile(shown, found[0], data, hashlib.sha256(data).hexdigest(), f"{uuid.uuid4().hex}.{found[1]}")
