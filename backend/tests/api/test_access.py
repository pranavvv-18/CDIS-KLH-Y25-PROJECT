"""Who can see and do what. Confidentiality is checked against the raw response text."""

import json
import uuid

import pytest

from app.db.models import User
from app.workflows.lifecycle import Role

MISSING = str(uuid.uuid4())


def test_every_endpoint_needs_a_session(client):
    from app.main import app

    public = {"/health"} | {
        f"/api/v1/auth/{p}"
        for p in ("login", "register", "registration-options", "refresh", "logout", "password-reset", "password-reset/confirm")
    }
    checked = 0
    for path, methods in app.openapi()["paths"].items():
        if path in public or path.endswith("/content"):  # Opened with a signed token instead; see test_files.
            continue
        url = path
        for name in ("grievance_id", "user_id", "record_id", "notification_id", "attachment_id"):
            url = url.replace(f"{{{name}}}", MISSING)
        for method in methods:
            r = client.request(method, url)
            assert r.status_code == 401, f"{method} {path} answered {r.status_code}"
            checked += 1
    assert checked == 32


def test_administrator_endpoints_refuse_everyone_else(world):
    gid = world.at("SUBMITTED")
    user = {"role": "admin", "fullName": "New Name", "email": "x@ael-demo.example", "employeeCode": "DEMO-1", "designation": "Any"}
    user |= {"departmentId": str(world.dept.id), "locationId": str(world.loc.id)}
    calls = [
        ("GET", "/users", None),
        ("POST", "/users", user),
        ("PUT", f"/users/{world.employee.id}", user),
        ("PATCH", f"/users/{world.employee.id}", {"isActive": False}),
        ("GET", "/assignments/workload", None),
        ("GET", "/analytics/dashboard", None),
        ("GET", "/analytics/report?from=2026-01-01&to=2026-12-31", None),
        ("PATCH", f"/grievances/{gid}", {"priority": "LOW"}),
        ("PUT", f"/grievances/{gid}/assignment", {"handlerId": world.handler.id}),
    ]
    for resource in ("departments", "locations", "categories"):
        calls += [("POST", f"/{resource}", {"name": "Anything", "code": "ANY"}), ("PUT", f"/{resource}/{MISSING}", {"name": "Anything"})]
    for person in (world.employee, world.handler):
        for method, path, body in calls:
            person.request(method, path, 403, json=body)


def test_only_employees_submit(world):
    for person in (world.handler, world.admin):
        world.submit(person, expect=403)


def test_another_employees_grievance_looks_missing(world):
    gid = world.at("RESOLVED")
    expected = world.other.get(f"/grievances/{MISSING}", 404)
    assert world.other.get(f"/grievances/{gid}", 404) == expected
    assert world.other.get("/grievances/not-an-id", 404)["status"] == 404
    world.other.act(gid, "CLOSE", 404)
    world.other.post(f"/grievances/{gid}/remarks", 404, body="Let me in please", visibility="PUBLIC")
    assert world.other.get("/grievances")["total"] == 0
    assert world.other.get("/analytics/me")["total"] == 0
    assert world.other.get("/activity") == []


def test_handlers_see_only_their_assignments(world):
    gid = world.at("IN_PROGRESS")
    assert world.handler.get("/grievances")["total"] == 1
    world.handler2.get(f"/grievances/{gid}", 404)
    world.handler2.act(gid, "ESCALATE", 404, authority="Department head", reason="I would like this one please.")
    assert world.handler2.get("/grievances", handlerId=world.handler.id)["total"] == 0
    world.assign(gid, world.handler2)
    world.handler.get(f"/grievances/{gid}", 404)
    world.handler2.get(f"/grievances/{gid}")


def test_administrators_see_everything(world):
    world.at("SUBMITTED")
    world.at("IN_PROGRESS", by=world.other)
    assert world.admin.get("/grievances")["total"] == world.admin.get("/analytics/me")["total"] == 2


def test_role_comes_from_the_database_not_the_token(world):
    world.admin.get("/users")
    world.edit(User, world.admin.id, role=Role.EMPLOYEE)
    world.admin.get("/users", 403)


def test_invented_identity_fields_are_ignored(world):
    g = world.submit(employeeId=world.other.id, handlerId=world.handler.id, status="RESOLVED", reference="AGR-1999-0001")
    assert g["employee"]["id"] == world.employee.id
    assert (g["handler"], g["status"]) == (None, "SUBMITTED") and g["reference"] != "AGR-1999-0001"


# ---- Confidential grievances


def everything_a_handler_can_read(world, gid) -> str:
    h = world.handler
    responses = [
        h.get(f"/grievances/{gid}"),
        h.get("/grievances"),
        h.get("/activity", limit=100),
        h.get("/notifications"),
        h.get("/analytics/me"),
        h.get("/departments"),
        h.get("/locations"),
        h.get("/categories"),
    ]
    return json.dumps(responses)


@pytest.mark.parametrize("status", ["IN_PROGRESS", "RESOLVED", "CLOSED"])
def test_confidential_identity_never_reaches_the_handler(world, status):
    e = world.employee
    gid = world.at("PENDING_EMPLOYEE", isConfidential="true")
    e.act(gid, "PROVIDE_INFO", message="It happens on the second shift.")
    if status != "IN_PROGRESS":
        world.handler.act(gid, "RESOLVE", summary="The sensor was replaced.", actionTaken="Fitted a new sensor and tested it.")
    if status == "CLOSED":
        e.act(gid, "CLOSE", comment="Thank you.")
    text = everything_a_handler_can_read(world, gid)
    for secret in (e.id, e.name, e.email, e.code):
        assert secret not in text
    detail = world.handler.get(f"/grievances/{gid}")
    assert detail["employee"] == {"id": "withheld", "fullName": "Name withheld", "role": "employee", "employeeCode": None, "withheld": True}
    assert detail["timeline"][0]["actor"]["fullName"] == "Name withheld"


def test_searching_does_not_confirm_a_confidential_name(world):
    secret, open_one = world.at("ASSIGNED", isConfidential="true"), world.at("ASSIGNED")
    for term in (world.employee.name, world.employee.code, "esha"):
        assert [g["id"] for g in world.handler.get("/grievances", search=term)["items"]] == [open_one]
        assert world.admin.get("/grievances", search=term)["total"] == 2
    assert world.handler.get("/grievances", search="conveyor")["total"] == 2
    assert secret


def test_employee_and_administrator_see_who_raised_it(world):
    gid = world.at("ASSIGNED", isConfidential="true")
    for person in (world.employee, world.admin):
        who = person.get(f"/grievances/{gid}")["employee"]
        assert (who["fullName"], who["employeeCode"], who["withheld"]) == (world.employee.name, world.employee.code, False)


# ---- Internal remarks


def test_internal_text_never_reaches_the_employee(world):
    gid = world.submit()["id"]
    world.assign(gid, note="INTERNAL-1 call them first")
    world.handler.act(gid, "START_WORK")
    world.handler.post(f"/grievances/{gid}/remarks", body="INTERNAL-2 second failure", visibility="INTERNAL")
    world.handler.post(f"/grievances/{gid}/remarks", body="Parts are ordered.", visibility="PUBLIC")
    world.handler.act(gid, "ESCALATE", authority="Department head", reason="INTERNAL-3 above my spending limit")
    e = world.employee
    text = json.dumps([e.get(f"/grievances/{gid}"), e.get("/grievances"), e.get("/activity", limit=100), e.get("/notifications")])
    assert "INTERNAL" not in text and "Parts are ordered." in text
    detail = e.get(f"/grievances/{gid}")
    assert detail["escalation"]["authority"] == "Department head" and detail["escalation"]["reason"] is None
    staff = json.dumps(world.admin.get(f"/grievances/{gid}"))
    assert all(f"INTERNAL-{n}" in staff for n in (1, 2, 3))


def test_notifications_belong_to_one_person(world):
    world.submit()
    [n] = world.admin.get("/notifications")
    world.other.post(f"/notifications/{n['id']}/read", 404)
    world.admin2.post("/notifications/read-all", 204)
    assert world.admin.get("/notifications")[0]["isRead"] is False
    world.admin.post(f"/notifications/{n['id']}/read", 204)
    assert world.admin.get("/notifications")[0]["isRead"] is True
