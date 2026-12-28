"""Password hashing, access tokens, and random one-time secrets."""

import hashlib
import secrets
import uuid
from datetime import UTC, datetime, timedelta

import jwt
from argon2 import PasswordHasher, Type
from argon2.exceptions import InvalidHashError, VerificationError

from app.core.config import get_settings
from app.core.exceptions import NotFound, Unauthenticated

_hasher = PasswordHasher(type=Type.ID)  # Argon2id with the library's current recommended cost
_ALGORITHM = "HS256"
_ISSUER = "aparna-grievance-api"


def hash_password(password: str) -> str:
    return _hasher.hash(password)


# Checked when no account matches, so a wrong email takes as long as a wrong password.
_DUMMY_HASH = hash_password(secrets.token_urlsafe(16))


def verify_password(password: str, stored: str | None) -> bool:
    try:
        return _hasher.verify(stored or _DUMMY_HASH, password) and stored is not None
    except (VerificationError, InvalidHashError):
        return False


def needs_rehash(stored: str) -> bool:
    return _hasher.check_needs_rehash(stored)


def unusable_password() -> str:
    """For accounts whose owner has not chosen a password yet."""
    return hash_password(secrets.token_urlsafe(32))


def new_secret() -> str:
    return secrets.token_urlsafe(32)


def digest(secret: str) -> str:
    """Random 256-bit secrets need no salt or slow hash. Only this digest is stored."""
    return hashlib.sha256(secret.encode()).hexdigest()


def _encode(claims: dict, audience: str, lifetime: timedelta) -> tuple[str, datetime]:
    now = datetime.now(UTC)
    expires = now + lifetime
    token = jwt.encode(
        {**claims, "iss": _ISSUER, "aud": audience, "iat": now, "exp": expires},
        get_settings().jwt_secret.get_secret_value(),
        algorithm=_ALGORITHM,
    )
    return token, expires


def _decode(token: str, audience: str) -> dict:
    return jwt.decode(
        token,
        get_settings().jwt_secret.get_secret_value(),
        algorithms=[_ALGORITHM],
        audience=audience,
        issuer=_ISSUER,
        options={"require": ["exp", "iat", "aud", "iss", "sub", "sid"]},
    )


def create_access_token(user_id: uuid.UUID, session_id: uuid.UUID) -> tuple[str, datetime]:
    # The role is not in the token: it is read from the database on every request.
    return _encode({"sub": str(user_id), "sid": str(session_id)}, "api", timedelta(minutes=get_settings().access_token_minutes))


def read_access_token(token: str) -> tuple[uuid.UUID, uuid.UUID]:
    try:
        claims = _decode(token, "api")
        return uuid.UUID(claims["sub"]), uuid.UUID(claims["sid"])
    except (jwt.InvalidTokenError, ValueError) as err:
        raise Unauthenticated from err


def create_download_token(attachment_id: uuid.UUID, user_id: uuid.UUID, session_id: uuid.UUID) -> str:
    claims = {"sub": str(user_id), "sid": str(session_id), "att": str(attachment_id)}
    return _encode(claims, "download", timedelta(seconds=get_settings().download_url_seconds))[0]


def read_download_token(token: str, attachment_id: uuid.UUID) -> tuple[uuid.UUID, uuid.UUID]:
    try:
        claims = _decode(token, "download")
        if claims.get("att") != str(attachment_id):
            raise ValueError("token is for another file")
        return uuid.UUID(claims["sub"]), uuid.UUID(claims["sid"])
    except (jwt.InvalidTokenError, ValueError) as err:
        raise NotFound("This download link is not valid or has expired.") from err
