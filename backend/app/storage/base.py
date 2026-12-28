"""File storage behind a small interface, so an S3 version can replace the local one."""

from functools import lru_cache
from typing import Protocol

from app.core.config import get_settings


class FileStorage(Protocol):
    def save(self, key: str, data: bytes) -> None: ...

    def read(self, key: str) -> bytes:
        """Raises FileNotFoundError when the file is missing."""
        ...

    def delete(self, key: str) -> None: ...


@lru_cache
def get_storage() -> FileStorage:
    from app.storage.local import LocalStorage

    return LocalStorage(get_settings().upload_dir)
