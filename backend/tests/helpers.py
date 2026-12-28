"""A small set of people and shortcuts that every test can use."""

import io
import uuid
from dataclasses import dataclass
from datetime import timedelta

from PIL import Image
from sqlalchemy import update

from app.core.security import hash_password
from app.db.models import Category, Department, Grievance, Location, User
from app.db.session import SessionLocal
from app.workflows.lifecycle import Role

PASSWORD = "test1234"
API = "/api/v1"


def png(size=(8, 8)) -> bytes:
    out = io.BytesIO()
    Image.new("RGB", size, "navy").save(out, "PNG")
    return out.getvalue()


PDF = b"%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n"


@dataclass
class Person:
    """A signed-in user who calls the API."""

    client: object
    id: str
    name: str
    email: str
    code: str
    token: str

    def request(self, method: str, path: str, status: int = 200, **kw):
        r = self.client.request(method, API + path, headers={"Authorization": f"Bearer {self.token}"}, **kw)
        assert r.status_code == status, f"{method} {path}: expected {status}, got {r.status_code}: {r.text[:400]}"
        return r.json() if r.content and "json" in r.headers.get("content-type", "") else r

    def get(self, path, expect=200, **params):
        return self.request("GET", path, expect, params=params)

    def post(self, path, status=200, **json):
        return self.request("POST", path, status, json=json)

    def act(self, grievance_id, kind, status=200, **fields):
        return self.post(f"/grievances/{grievance_id}/actions", status, type=kind, **fields)


class World:
    def __init__(self, client):
        self.client = client
        with SessionLocal() as db:
            self.dept = Department(id=uuid.uuid4(), code="PRD", name="Production")
            self.dept2 = Department(id=uuid.uuid4(), code="HR", name="Human Resources")
            self.loc = Location(id=uuid.uuid4(), name="Test Plant")
            db.add_all([self.dept, self.dept2, self.loc])
            db.flush()
            self.cat = Category(id=uuid.uuid4(), name="Equipment", responsible_department_id=self.dept.id)
            db.add(self.cat)
            db.commit()
        self.employee = self.person("Esha Employee", Role.EMPLOYEE)
        self.other = self.person("Omar Otherperson", Role.EMPLOYEE)
        self.handler = self.person("Hari Handler", Role.HANDLER)
        self.handler2 = self.person("Hema Secondhandler", Role.HANDLER)
        self.admin = self.person("Asha Admin", Role.ADMIN)
        self.admin2 = self.person("Anil Secondadmin", Role.ADMIN)

    _next = 1000

    def add_user(self, name, role, active=True) -> User:
        World._next += 1
        with SessionLocal() as db:
            user = User(
                id=uuid.uuid4(),
                role=role,
                full_name=name,
                email=f"{name.lower().replace(' ', '.')}@ael-demo.example",
                password_hash=hash_password(PASSWORD),
                employee_code=f"TEST-{World._next}",
                designation="Tester",
                department_id=self.dept.id,
                location_id=self.loc.id,
                is_active=active,
            )
            db.add(user)
            db.commit()
        return user

    def sign_in(self, email, password=PASSWORD, status=200, remember=False):
        r = self.client.post(f"{API}/auth/login", json={"email": email, "password": password, "rememberMe": remember})
        assert r.status_code == status, r.text
        return r

    def person(self, name, role) -> Person:
        u = self.add_user(name, role)
        token = self.sign_in(u.email).json()["accessToken"]
        self.client.cookies.clear()
        return Person(self.client, str(u.id), name, u.email, u.employee_code, token)

    def form(self, **changes) -> dict:
        return {
            "title": "Conveyor stops without warning",
            "description": "The conveyor stopped three times this week in the middle of a run.",
            "categoryId": str(self.cat.id),
            "departmentId": str(self.dept.id),
            "locationId": str(self.loc.id),
            "priority": "HIGH",
            "isConfidential": "false",
        } | changes

    def submit(self, by: Person | None = None, files=(), expect=201, **changes):
        # `files` always holds one entry, so the request is multipart even without uploads.
        parts = [("attachments", f) for f in files] or [("nothing", (None, ""))]
        return (by or self.employee).request("POST", "/grievances", expect, data=self.form(**changes), files=parts)

    def at(self, status: str, by: Person | None = None, **changes) -> str:
        """A grievance brought to `status` through the API. Returns its ID."""
        owner = by or self.employee
        gid = self.submit(owner, **changes)["id"]
        steps = {
            "UNDER_REVIEW": lambda: self.admin.act(gid, "START_REVIEW"),
            "ASSIGNED": lambda: self.assign(gid),
            "IN_PROGRESS": lambda: self.handler.act(gid, "START_WORK"),
        }
        path = {
            "SUBMITTED": [],
            "UNDER_REVIEW": ["UNDER_REVIEW"],
            "REJECTED": [],
            "ASSIGNED": ["ASSIGNED"],
        }.get(status, ["ASSIGNED", "IN_PROGRESS"])
        for step in path:
            steps[step]()
        if status == "PENDING_EMPLOYEE":
            self.handler.act(gid, "REQUEST_INFO", question="Which shift does it happen on?")
        elif status == "ESCALATED":
            self.handler.act(gid, "ESCALATE", authority="Department head", reason="Needs a purchase above my limit.")
        elif status in ("RESOLVED", "CLOSED"):
            self.handler.act(gid, "RESOLVE", summary="The sensor was replaced.", actionTaken="Fitted a new sensor and tested it.")
            if status == "CLOSED":
                owner.act(gid, "CLOSE", comment=None)
        elif status == "REJECTED":
            self.admin.act(gid, "REJECT", reason="This is a duplicate of an earlier grievance.")
        return gid

    def assign(self, gid, handler: Person | None = None, status=200, note=None):
        body = {"handlerId": (handler or self.handler).id, "note": note}
        return self.admin.request("PUT", f"/grievances/{gid}/assignment", status, json=body)

    def edit(self, model, row_id, **values):
        """Change a row directly, for example to move it back in time."""
        with SessionLocal() as db:
            db.execute(update(model).where(model.id == uuid.UUID(str(row_id))).values(**values))
            db.commit()

    def age(self, gid, **delta):
        """Make a resolution older."""
        with SessionLocal() as db:
            g = db.get(Grievance, uuid.UUID(gid))
            g.resolved_at -= timedelta(**delta)
            db.commit()
