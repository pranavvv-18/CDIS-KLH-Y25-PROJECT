import re
from datetime import UTC, datetime, timedelta

import pytest
from sqlalchemy import select

from app.core.config import get_settings
from app.core.rate_limit import limiter
from app.db.models import AuthSession, PasswordResetToken, RefreshToken, User
from app.services import auth as auth_service
from app.workflows.lifecycle import Role
from tests.helpers import API, PASSWORD

LATER = lambda **d: datetime.now(UTC) + timedelta(**d)  # noqa: E731


def new_employee(world, **changes):
    return {
        "fullName": "Nila Newperson",
        "email": "nila@ael-demo.example",
        "employeeCode": "demo-9001",
        "designation": "Operator",
        "departmentId": str(world.dept.id),
        "locationId": str(world.loc.id),
        "password": "secret123",
    } | changes


@pytest.fixture
def outbox(monkeypatch):
    sent = []

    class Email:
        def send(self, to, subject, body):
            sent.append((to, re.search(r"#token=(\S+)", body).group(1)))

    monkeypatch.setattr(auth_service, "get_email", Email)
    return sent


# ---- Signing in


def test_login_returns_the_session_shape(world):
    r = world.sign_in(world.employee.email.upper())
    body = r.json()
    assert set(body) == {"user", "accessToken", "expiresAt"}
    assert set(body["user"]) == {
        "id", "role", "fullName", "email", "phone", "employeeCode", "designation", "departmentId", "locationId", "isActive", "createdAt",
    }  # fmt: skip
    cookie = r.headers["set-cookie"]
    for part in ("HttpOnly", "Secure", "SameSite=strict", "Path=/api/v1/auth"):
        assert part.lower() in cookie.lower()
    assert "expires=" not in cookie.lower() and "ael_refresh" not in r.text


def test_remember_me_makes_the_cookie_last(world):
    assert "expires=" in world.sign_in(world.employee.email, remember=True).headers["set-cookie"].lower()


def test_wrong_password_and_unknown_email_look_the_same(world):
    a = world.sign_in(world.employee.email, "wrong-pass1", 401).json()
    b = world.sign_in("nobody@ael-demo.example", "wrong-pass1", 401).json()
    assert a == b == {"status": 401, "message": "The email or password is incorrect."}


def test_deactivated_account(world):
    u = world.add_user("Ina Inactive", Role.EMPLOYEE, active=False)
    world.sign_in(u.email, status=403)
    world.sign_in(u.email, "wrong-pass1", 401)


def test_deactivation_ends_current_sessions(world):
    world.employee.get("/auth/me")
    world.admin.request("PATCH", f"/users/{world.employee.id}", json={"isActive": False})
    world.employee.get("/auth/me", 401)


def test_login_attempts_are_limited(world, monkeypatch):
    monkeypatch.setattr(get_settings(), "rate_limit_enabled", True)
    limiter.reset()
    for _ in range(8):
        world.sign_in(world.employee.email, "wrong-pass1", 401)
    r = world.sign_in(world.employee.email, status=429)
    assert int(r.headers["retry-after"]) > 0
    world.sign_in(world.other.email)
    limiter.reset()


# ---- Registering


def test_registration_creates_a_signed_in_employee(world, client):
    r = client.post(f"{API}/auth/register", json=new_employee(world))
    assert r.status_code == 201
    user = r.json()["user"]
    assert (user["role"], user["employeeCode"]) == ("employee", "DEMO-9001")
    world.sign_in("nila@ael-demo.example", "secret123")


@pytest.mark.parametrize("extra", [{"role": "admin"}, {"isActive": False}, {"id": "11111111-1111-1111-1111-111111111111"}])
def test_registration_ignores_privileged_fields(world, client, extra):
    user = client.post(f"{API}/auth/register", json=new_employee(world, **extra)).json()["user"]
    assert user["role"] == "employee" and user["isActive"] and user["id"] != extra.get("id")


@pytest.mark.parametrize(
    ("changes", "status", "field"),
    [
        ({"email": "someone@gmail.com"}, 422, "email"),
        ({"password": "short1"}, 422, "password"),
        ({"password": "onlyletters"}, 422, "password"),
        ({"employeeCode": "12"}, 422, "employeeCode"),
        ({"departmentId": "11111111-1111-1111-1111-111111111111"}, 422, "departmentId"),
        ({"email": "esha.employee@ael-demo.example"}, 409, "email"),
    ],
)
def test_registration_errors_name_the_field(world, client, changes, status, field):
    r = client.post(f"{API}/auth/register", json=new_employee(world, **changes))
    assert (r.status_code, r.json()["field"]) == (status, field)


def test_registration_options_are_active_only(world, client):
    world.admin.request("PUT", f"/departments/{world.dept2.id}", json={"code": "HR", "name": "Human Resources", "isActive": False})
    body = client.get(f"{API}/auth/registration-options").json()
    assert [d["name"] for d in body["departments"]] == ["Production"]
    assert body["locations"] == [{"id": str(world.loc.id), "name": "Test Plant"}]


# ---- Sessions


def test_expired_access_token(world, monkeypatch):
    monkeypatch.setattr(get_settings(), "access_token_minutes", -1)
    world.employee.token = world.sign_in(world.employee.email).json()["accessToken"]
    assert world.employee.get("/auth/me", 401)["message"] == "Your session has ended. Sign in again."


def test_refresh_rotates_the_cookie(world, client):
    world.sign_in(world.employee.email)
    first = client.cookies["ael_refresh"]
    r = client.post(f"{API}/auth/refresh")
    assert r.status_code == 200 and r.json()["user"]["email"] == world.employee.email
    assert client.cookies["ael_refresh"] != first


def test_refresh_without_a_cookie_is_not_an_error(client):
    assert client.post(f"{API}/auth/refresh").status_code == 204


def test_reusing_a_replaced_refresh_token_ends_the_session(world, client, db):
    token = world.sign_in(world.employee.email).json()["accessToken"]
    stolen = client.cookies["ael_refresh"]
    client.post(f"{API}/auth/refresh")
    # Within a few seconds it is taken as two tabs, not theft.
    client.cookies.clear()
    assert client.post(f"{API}/auth/refresh", headers={"Cookie": f"ael_refresh={stolen}"}).status_code == 200
    db.execute(RefreshToken.__table__.update().values(used_at=LATER(seconds=-30)))
    db.commit()
    client.cookies.clear()
    assert client.post(f"{API}/auth/refresh", headers={"Cookie": f"ael_refresh={stolen}"}).status_code == 401
    world.employee.token = token
    world.employee.get("/auth/me", 401)


def test_expired_session_cannot_be_refreshed(world, client, db):
    world.sign_in(world.employee.email)
    db.execute(AuthSession.__table__.update().values(expires_at=LATER(seconds=-1)))
    db.commit()
    assert client.post(f"{API}/auth/refresh").status_code == 401
    world.employee.get("/auth/me", 401)


def test_logout_revokes_access_and_refresh_tokens(world, client):
    world.employee.token = world.sign_in(world.employee.email).json()["accessToken"]
    cookie = client.cookies["ael_refresh"]
    world.employee.post("/auth/logout", 204)
    world.employee.get("/auth/me", 401)
    client.cookies.clear()
    assert client.post(f"{API}/auth/refresh", headers={"Cookie": f"ael_refresh={cookie}"}).status_code == 401


def test_cookie_endpoints_refuse_unknown_sites(world, client):
    world.sign_in(world.employee.email)
    assert client.post(f"{API}/auth/refresh", headers={"Origin": "https://evil.example"}).status_code == 403
    assert client.post(f"{API}/auth/refresh", headers={"Origin": "http://localhost:5173"}).status_code == 200


# ---- Passwords


def test_change_password_signs_out_other_devices(world):
    other_device = world.sign_in(world.employee.email).json()["accessToken"]
    r = world.employee.post("/auth/change-password", 422, currentPassword="wrong-pass1", newPassword="brandnew1")
    assert r["field"] == "currentPassword"
    world.employee.post("/auth/change-password", 204, currentPassword=PASSWORD, newPassword="brandnew1")
    world.employee.get("/auth/me")
    world.employee.token = other_device
    world.employee.get("/auth/me", 401)
    world.sign_in(world.employee.email, status=401)
    world.sign_in(world.employee.email, "brandnew1")


def ask_reset(client, email):
    return client.post(f"{API}/auth/password-reset", json={"email": email})


def confirm(client, token, password="brandnew1"):
    return client.post(f"{API}/auth/password-reset/confirm", json={"token": token, "newPassword": password})


def test_password_reset_works_once_and_signs_out(world, client, db, outbox):
    assert ask_reset(client, world.employee.email).status_code == 204
    [(to, token)] = outbox
    assert to == world.employee.email
    assert db.scalar(select(PasswordResetToken.token_hash)) != token
    assert confirm(client, token).status_code == 204
    world.employee.get("/auth/me", 401)
    world.sign_in(world.employee.email, "brandnew1")
    assert confirm(client, token, "another12").status_code == 422


def test_password_reset_does_not_reveal_accounts(world, client, outbox):
    known, unknown = ask_reset(client, world.employee.email), ask_reset(client, "nobody@ael-demo.example")
    assert (known.status_code, known.content) == (unknown.status_code, unknown.content) == (204, b"")
    assert len(outbox) == 1


def test_expired_replaced_and_invented_reset_tokens(world, client, db, outbox):
    ask_reset(client, world.employee.email)
    ask_reset(client, world.employee.email)
    (_, old), (_, new) = outbox
    assert confirm(client, old).status_code == 422
    assert confirm(client, "invented").status_code == 422
    db.execute(PasswordResetToken.__table__.update().values(expires_at=LATER(seconds=-1)))
    db.commit()
    assert confirm(client, new).status_code == 422
    world.sign_in(world.employee.email)


def test_secrets_are_not_stored_in_plain_text(world, client, db):
    world.sign_in(world.employee.email)
    assert client.cookies["ael_refresh"] not in list(db.scalars(select(RefreshToken.token_hash)))
    assert all(h.startswith("$argon2id$") for h in db.scalars(select(User.password_hash)))


def test_new_users_choose_their_own_password(world, client, outbox):
    body = new_employee(world, role="handler", phone=None)
    del body["password"]
    created = world.admin.post("/users", 201, **body)
    assert "password" not in str(created).lower()
    world.sign_in(body["email"], "demo1234", 401)
    assert confirm(client, outbox[0][1], "mine12345").status_code == 204
    assert world.sign_in(body["email"], "mine12345").json()["user"]["role"] == "handler"
