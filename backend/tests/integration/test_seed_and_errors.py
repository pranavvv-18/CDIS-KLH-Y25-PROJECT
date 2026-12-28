import json
import logging

import pytest
from sqlalchemy import func, select
from sqlalchemy.exc import OperationalError

from app.api.v1.endpoints import insights as endpoint
from app.core.config import get_settings
from app.core.logging import JsonFormatter
from app.db.models import Attachment, Grievance, GrievanceEvent, User
from app.storage.base import get_storage
from app.workflows.lifecycle import Status
from scripts import seed
from tests.helpers import API


def test_seed_is_complete_and_repeatable(db, client):
    assert seed.seed(db) is True
    counts = dict(db.execute(select(Grievance.status, func.count()).group_by(Grievance.status)).all())
    assert set(counts) == set(Status) and sum(counts.values()) == 90
    assert seed.seed(db) is False
    assert db.scalar(select(func.count(User.id))) == 33
    assert db.scalar(select(func.max(GrievanceEvent.at))) < seed.utcnow()
    for a in db.scalars(select(Attachment)):
        assert len(get_storage().read(a.storage_key)) == a.size_bytes
    for name in ("kiran.bhaskar", "vivek.raghunath", "meera.nandakumar"):
        r = client.post(f"{API}/auth/login", json={"email": f"{name}@ael-demo.example", "password": "demo1234"})
        assert r.status_code == 200


@pytest.mark.parametrize("env", ["production", "test"])
def test_seed_command_refuses_other_environments(db, monkeypatch, capsys, env):
    monkeypatch.setattr(get_settings(), "app_env", env)
    monkeypatch.setattr("sys.argv", ["seed", "--reset"])
    db.add(seed.Department(code="KEEP", name="Keep me"))
    db.commit()
    assert seed.main() == 1 and "Refused" in capsys.readouterr().out
    assert db.scalar(select(func.count(seed.Department.id))) == 1


# ---- Errors


def test_unexpected_errors_reveal_nothing(world, monkeypatch, caplog):
    def explode(*_):
        raise RuntimeError("secret detail: SELECT password_hash FROM users")

    monkeypatch.setattr(endpoint.insights, "my_totals", explode)
    r = world.client.get(
        f"{API}/analytics/me", headers={"Authorization": f"Bearer {world.employee.token}", "Origin": "http://localhost:5173"}
    )
    assert r.status_code == 500
    assert r.json() == {"status": 500, "message": "Something went wrong on the server. Please try again."}
    # The browser can read it, and staff can find it in the log.
    assert r.headers["access-control-allow-origin"] == "http://localhost:5173" and r.headers["x-request-id"]


def test_database_outage_is_a_503(world, monkeypatch):
    def down(*_):
        raise OperationalError("SELECT 1", {}, Exception("connection refused at 10.0.0.5"))

    monkeypatch.setattr(endpoint.insights, "my_totals", down)
    r = world.employee.get("/analytics/me", 503)
    assert "10.0.0.5" not in str(r)


def test_error_shape_for_unknown_paths_and_bad_json(client):
    assert client.get(f"{API}/nothing-here").json() == {"status": 404, "message": "Not Found"}
    r = client.post(f"{API}/auth/login", content=b"{oops", headers={"content-type": "application/json"})
    assert (r.status_code, r.json()["message"]) == (400, "The request body is not valid JSON.")
    r = client.post(f"{API}/auth/login", json={"email": "a@b.example"})
    assert (r.status_code, r.json()) == (422, {"status": 422, "message": "password is required.", "field": "password"})


def test_cors_allows_only_the_frontend(client):
    def preflight(origin):
        return client.options(f"{API}/grievances", headers={"Origin": origin, "Access-Control-Request-Method": "GET"})

    ok = preflight("http://localhost:5173")
    assert ok.headers["access-control-allow-origin"] == "http://localhost:5173"
    assert ok.headers["access-control-allow-credentials"] == "true"
    assert "access-control-allow-origin" not in preflight("https://evil.example").headers


def test_logs_hold_no_passwords_tokens_or_queries(world, caplog):
    records = []
    handler = logging.Handler()
    handler.emit = lambda r: records.append(JsonFormatter().format(r))
    logging.getLogger().addHandler(handler)
    try:
        world.sign_in(world.employee.email)
        world.sign_in(world.employee.email, "wrong-pass1", 401)
        world.client.post(f"{API}/auth/password-reset", json={"email": world.employee.email})
        world.employee.get("/grievances", search="private words")
    finally:
        logging.getLogger().removeHandler(handler)
    text = "\n".join(records)
    assert json.loads(records[-1])["path"] == f"{API}/grievances"
    for secret in ("test1234", "wrong-pass1", world.employee.token, "private words", "token="):
        assert secret not in text


def test_health(client):
    assert client.get("/health").json() == {"status": "ok"}
