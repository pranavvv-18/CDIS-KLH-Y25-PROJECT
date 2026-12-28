"""
Tests run against a real PostgreSQL server in a database made for them.

Set TEST_DATABASE_URL, or start the throwaway server from docker-compose.yml:
    docker compose --profile test up -d db-test

The database name must end in `_test`; anything else is refused, because the
tables are emptied before every test. TEST_DATABASE_SUFFIX gives parallel runs
a database each.
"""

import os
import tempfile
from pathlib import Path

import psycopg
from psycopg import sql
from sqlalchemy.engine import make_url

_url = make_url(os.environ.get("TEST_DATABASE_URL", "postgresql+psycopg://test:test@localhost:5434/ael_grievance_test"))
if suffix := os.environ.get("TEST_DATABASE_SUFFIX"):
    _url = _url.set(database=f"{suffix}_{_url.database}")
if not _url.database.endswith("_test"):
    raise SystemExit("Refused: the test database name must end in _test.")

# Set before the application is imported, and stronger than any local .env file.
os.environ.update(
    APP_ENV="test",
    DATABASE_URL=_url.render_as_string(hide_password=False),
    JWT_SECRET="only-for-automated-tests-0123456789abcdef",
    UPLOAD_DIR=tempfile.mkdtemp(prefix="ael-test-uploads-"),
    RATE_LIMIT_ENABLED="false",
    EMAIL_BACKEND="disabled",
    CORS_ORIGINS="http://localhost:5173",
    PUBLIC_API_URL="http://testserver",
    FRONTEND_URL="http://localhost:5173",
    REFRESH_REUSE_GRACE_SECONDS="10",
)

import pytest
from alembic.config import Config
from fastapi.testclient import TestClient
from sqlalchemy import text

from alembic import command
from app.core import security
from app.db.base import Base
from app.db.session import SessionLocal, engine
from app.main import app
from tests.helpers import World

ROOT = Path(__file__).parent.parent


@pytest.fixture(scope="session", autouse=True)
def database():
    """Create the test database if needed, and build it with the real migrations."""
    with psycopg.connect(_url.set(drivername="postgresql", database="postgres").render_as_string(False), autocommit=True) as admin:
        name = sql.Identifier(_url.database)
        admin.execute(sql.SQL("DROP DATABASE IF EXISTS {} WITH (FORCE)").format(name))
        admin.execute(sql.SQL("CREATE DATABASE {}").format(name))
    command.upgrade(Config(ROOT / "alembic.ini"), "head")
    yield
    engine.dispose()


@pytest.fixture(scope="session", autouse=True)
def quick_hashing():
    """Real Argon2id at a low cost, so hundreds of accounts do not slow the suite."""
    original = security._hasher
    security._hasher = security.PasswordHasher(time_cost=1, memory_cost=1024, parallelism=1)
    yield
    security._hasher = original


@pytest.fixture(autouse=True)
def clean(database):
    tables = ", ".join(t.name for t in Base.metadata.sorted_tables)
    with engine.begin() as connection:
        connection.execute(text(f"TRUNCATE {tables}"))


@pytest.fixture
def db():
    with SessionLocal() as session:
        yield session


@pytest.fixture
def client():
    with TestClient(app, base_url="https://testserver") as c:
        yield c


@pytest.fixture
def world(client) -> World:
    """Two employees, two handlers and two administrators, with the setup data they need."""
    return World(client)
