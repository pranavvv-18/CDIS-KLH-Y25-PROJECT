"""
A small in-memory sliding window for the sign-in endpoints.

It counts per process, which is right for this single-container deployment.
Several workers or servers would need a shared store instead.
"""

import threading
import time
from collections import defaultdict, deque

from app.core.config import get_settings
from app.core.exceptions import TooManyRequests


class RateLimiter:
    def __init__(self) -> None:
        self._hits: dict[str, deque[float]] = defaultdict(deque)
        self._lock = threading.Lock()

    def hit(self, key: str, limit: int, window_seconds: int) -> None:
        if not get_settings().rate_limit_enabled:
            return
        now = time.monotonic()
        with self._lock:
            hits = self._hits[key]
            while hits and hits[0] <= now - window_seconds:
                hits.popleft()
            if len(hits) >= limit:
                raise TooManyRequests(int(hits[0] + window_seconds - now) + 1)
            hits.append(now)
            if len(self._hits) > 10_000:  # Forget idle keys, so memory stays bounded.
                for k in [k for k, v in self._hits.items() if not v or v[-1] <= now - 3600]:
                    del self._hits[k]

    def clear(self, key: str) -> None:
        with self._lock:
            self._hits.pop(key, None)

    def reset(self) -> None:
        with self._lock:
            self._hits.clear()


limiter = RateLimiter()
