import uuid
from datetime import UTC, datetime, timedelta

import jwt
import pytest
from pydantic import ValidationError

from app.core import security
from app.core.config import EXAMPLE_JWT_SECRET, Settings, get_settings
from app.core.exceptions import NotFound, TooManyRequests, Unauthenticated
from app.core.rate_limit import RateLimiter

GOOD = {"database_url": "postgresql+psycopg://x/y", "jwt_secret": "s" * 40, "_env_file": None}


def test_passwords_are_argon2id_and_salted():
    a, b = security.hash_password("demo1234"), security.hash_password("demo1234")
    assert a.startswith("$argon2id$") and a != b and "demo1234" not in a
    assert security.verify_password("demo1234", a)
    assert not security.verify_password("demo12345", a)
    assert not security.verify_password("anything", None)


def test_access_token_round_trip_carries_no_role():
    user, session = uuid.uuid4(), uuid.uuid4()
    token, _ = security.create_access_token(user, session)
    assert security.read_access_token(token) == (user, session)
    assert "role" not in jwt.decode(token, options={"verify_signature": False})


def _token(key=None, algorithm="HS256", **changes):
    now = datetime.now(UTC)
    claims = {"sub": str(uuid.uuid4()), "sid": str(uuid.uuid4()), "aud": "api", "iss": "aparna-grievance-api"}
    claims |= {"iat": now, "exp": now + timedelta(minutes=5)} | changes
    return jwt.encode(claims, get_settings().jwt_secret.get_secret_value() if key is None else key, algorithm=algorithm)


def test_bad_access_tokens_are_refused():
    security.read_access_token(_token())
    bad = [
        _token(exp=datetime.now(UTC) - timedelta(seconds=1)),
        _token(key="another-secret-another-secret-another"),
        _token(key="", algorithm="none"),
        _token(aud="download"),
        _token(sub="not-an-id"),
        "garbage",
    ]
    for token in bad:
        with pytest.raises(Unauthenticated):
            security.read_access_token(token)


def test_download_token_works_for_one_file_only():
    file, user, session = uuid.uuid4(), uuid.uuid4(), uuid.uuid4()
    token = security.create_download_token(file, user, session)
    assert security.read_download_token(token, file) == (user, session)
    with pytest.raises(NotFound):
        security.read_download_token(token, uuid.uuid4())
    with pytest.raises(Unauthenticated):
        security.read_access_token(token)


@pytest.mark.parametrize(
    "changes",
    [
        {"jwt_secret": "short"},
        {"cors_origins": "*"},
        {"app_env": "production", "jwt_secret": EXAMPLE_JWT_SECRET},
        {"app_env": "production", "email_backend": "console"},
    ],
)
def test_unsafe_settings_are_refused(changes, monkeypatch):
    for name in ("CORS_ORIGINS", "JWT_SECRET", "EMAIL_BACKEND", "APP_ENV"):
        monkeypatch.delenv(name)
    Settings(**GOOD)
    with pytest.raises(ValidationError):
        Settings(**GOOD | changes)


def test_rate_limiter_blocks_then_clears(monkeypatch):
    monkeypatch.setattr(get_settings(), "rate_limit_enabled", True)
    limiter = RateLimiter()
    for _ in range(3):
        limiter.hit("k", 3, 60)
    with pytest.raises(TooManyRequests) as err:
        limiter.hit("k", 3, 60)
    assert 0 < err.value.retry_after <= 61
    limiter.hit("someone else", 3, 60)
    limiter.clear("k")
    limiter.hit("k", 3, 60)
