"""Request logging, a safe answer for unexpected errors, a body size limit and security headers."""

import json
import logging
import time
import uuid

from starlette.types import ASGIApp, Message, Receive, Scope, Send

from app.core.exceptions import PayloadTooLarge
from app.core.logging import request_id

logger = logging.getLogger("app.request")

# Five 5 MB files plus the form around them.
MAX_BODY = 26 * 1024 * 1024
MAX_JSON_BODY = 256 * 1024
_HEADERS = {
    b"x-content-type-options": b"nosniff",
    b"referrer-policy": b"no-referrer",
    b"cache-control": b"no-store",
}


def error_body(status: int, message: str, field: str | None = None) -> dict:
    return {"status": status, "message": message, **({"field": field} if field else {})}


class RequestMiddleware:
    """Sits inside the CORS layer, so browsers can read error responses too."""

    def __init__(self, app: ASGIApp):
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            return await self.app(scope, receive, send)
        rid = uuid.uuid4().hex[:16]
        token = request_id.set(rid)
        started, status, begun = time.perf_counter(), 500, False
        headers = dict(scope["headers"])
        limit = MAX_BODY if headers.get(b"content-type", b"").startswith(b"multipart/") else MAX_JSON_BODY
        received = 0

        async def limited_receive() -> Message:
            nonlocal received
            message = await receive()
            received += len(message.get("body", b""))
            if received > limit:
                raise PayloadTooLarge("The request is too large.")
            return message

        async def send_with_headers(message: Message) -> None:
            nonlocal status, begun
            if message["type"] == "http.response.start":
                status, begun = message["status"], True
                present = {k.lower() for k, _ in message["headers"]}
                message["headers"] += [(k, v) for k, v in _HEADERS.items() if k not in present]
                message["headers"].append((b"x-request-id", rid.encode()))
            await send(message)

        async def fail(code: int, message: str) -> None:
            body = json.dumps(error_body(code, message)).encode()
            await send_with_headers(
                {
                    "type": "http.response.start",
                    "status": code,
                    "headers": [(b"content-type", b"application/json"), (b"content-length", str(len(body)).encode())],
                }
            )
            await send({"type": "http.response.body", "body": body})

        try:
            if int(headers.get(b"content-length", b"0") or 0) > limit:
                await fail(413, "The request is too large.")
            else:
                await self.app(scope, limited_receive, send_with_headers)
        except Exception:
            logger.exception("Unhandled error")
            if begun:
                raise
            await fail(500, "Something went wrong on the server. Please try again.")
        finally:
            # The path only: query strings can carry search text and download tokens.
            extra = {"method": scope["method"], "path": scope["path"], "status": status}
            if scope["path"] != "/health" or status != 200:  # Health checks run every few seconds.
                logger.info("request", extra=extra | {"duration_ms": round((time.perf_counter() - started) * 1000)})
            request_id.reset(token)
