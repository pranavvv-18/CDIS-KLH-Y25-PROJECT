import re
from pathlib import Path

# Keys are made by the server: random hex plus a known extension. Nothing a user typed becomes a path.
_KEY = re.compile(r"[0-9a-f]{32}\.(jpg|png|webp|pdf)")


class LocalStorage:
    def __init__(self, root: Path):
        self.root = root.resolve()
        self.root.mkdir(parents=True, exist_ok=True)

    def _path(self, key: str) -> Path:
        if not _KEY.fullmatch(key):
            raise ValueError("Unexpected storage key.")
        return self.root / key[:2] / key

    def save(self, key: str, data: bytes) -> None:
        path = self._path(key)
        path.parent.mkdir(exist_ok=True)
        with path.open("xb") as f:  # Never overwrite an existing file.
            f.write(data)

    def read(self, key: str) -> bytes:
        return self._path(key).read_bytes()

    def delete(self, key: str) -> None:
        self._path(key).unlink(missing_ok=True)
