"""
Outgoing email. Real delivery is not implemented yet.

`console` writes the message to the server log so the flow can be tried
locally. Settings refuse it in production, because the link is a secret.
"""

import logging
from functools import lru_cache
from typing import Protocol

from app.core.config import get_settings

logger = logging.getLogger("app.email")


class EmailSender(Protocol):
    def send(self, to: str, subject: str, body: str) -> None: ...


class ConsoleEmail:
    def send(self, to: str, subject: str, body: str) -> None:
        logger.warning("DEVELOPMENT EMAIL to %s | %s | %s", to, subject, body)


class DisabledEmail:
    def send(self, to: str, subject: str, body: str) -> None:
        logger.warning("Email is not configured. A message was not sent: %s", subject)


@lru_cache
def get_email() -> EmailSender:
    return ConsoleEmail() if get_settings().email_backend == "console" else DisabledEmail()
