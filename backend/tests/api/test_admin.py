"""Users, setup data, lists and analytics."""

from datetime import UTC, datetime, timedelta
from zoneinfo import ZoneInfo

import pytest

from app.db.models import Grievance
from app.workflows.lifecycle import Role


def user_input(world, person=None, **changes):
    base = {"role": "employee", "fullName": "Nila Newperson", "email": "nila@ael-demo.example", "employeeCode": "DEMO-9001"}
    if person:
        base = {"role": "handler", "fullName": person.name, "email": person.email, "employeeCode": person.code}
    return base | {"phone": None, "designation": "Tester", "departmentId": str(world.dept.id), "locationId": str(world.loc.id)} | changes


# ---- Users


def test_list_search_and_filter_users(world):
    get = lambda **p: [u["fullName"] for u in world.admin.get("/users", **p)]  # noqa: E731
    assert len(get()) == 6 and get() == sorted(get())
    assert get(role="handler") == ["Hari Handler", "Hema Secondhandler"]
    assert get(role="all", departmentId="all", search="OMAR") == ["Omar Otherperson"]
    assert get(search="100%") == [] and get(departmentId=str(world.dept2.id)) == []


def test_passwords_never_appear_in_responses(world):
    assert "password" not in str(world.admin.get("/users")).lower() and "argon2" not in str(world.admin.get("/users"))


def test_create_and_update_user(world):
    u = world.admin.post("/users", 201, **user_input(world, phone="+91 40 1234 5678"))
    changed = world.admin.request("PUT", f"/users/{u['id']}", json=user_input(world, fullName="Nila Changed", role="handler"))
    assert (changed["fullName"], changed["role"], changed["phone"]) == ("Nila Changed", "handler", None)
    assert world.admin.post("/users", 409, **user_input(world))["field"] == "email"
    assert world.admin.post("/users", 409, **user_input(world, email="b@ael-demo.example"))["field"] == "employeeCode"
    assert world.admin.post("/users", 422, **user_input(world, phone="call me"))["field"] == "phone"


def test_busy_handlers_keep_their_role(world):
    gid = world.at("IN_PROGRESS")
    path = f"/users/{world.handler.id}"
    assert "1 open grievance." in world.admin.request("PATCH", path, 409, json={"isActive": False})["message"]
    world.admin.request("PUT", path, 409, json=user_input(world, world.handler, role="employee"))
    world.admin.request("PUT", path, json=user_input(world, world.handler, designation="Senior tester"))
    world.assign(gid, world.handler2)
    assert world.admin.request("PATCH", path, json={"isActive": False})["isActive"] is False


def test_administrators_cannot_lock_themselves_out(world):
    path = f"/users/{world.admin.id}"
    world.admin.request("PATCH", path, 409, json={"isActive": False})
    r = world.admin.request("PUT", path, 409, json=user_input(world, world.admin, role="employee"))
    assert r["field"] == "role"


def test_profile_changes_only_what_it_should(world):
    body = {"fullName": "Esha Renamed", "phone": "+91 98765 43210", "locationId": str(world.loc.id)}
    r = world.employee.request("PATCH", "/users/me", json=body | {"role": "admin", "email": "admin@ael-demo.example"})
    assert (r["fullName"], r["phone"], r["role"], r["email"]) == ("Esha Renamed", "+91 98765 43210", "employee", world.employee.email)


# ---- Setup


@pytest.mark.parametrize("resource", ["departments", "locations", "categories"])
def test_setup_records(world, resource):
    body = {
        "name": "Night Shift",
        "description": "Fictional",
        "code": "ns",
        "isActive": True,
        "responsibleDepartmentId": str(world.dept.id),
    }
    made = world.admin.post(f"/{resource}", 201, **body)
    assert world.admin.post(f"/{resource}", 409, **body | {"name": " night SHIFT ", "code": "XX"})["field"] == "name"
    if resource == "departments":
        assert made["code"] == "NS"
        assert world.admin.post("/departments", 409, **body | {"name": "Another"})["field"] == "code"
    same_name = world.admin.request("PUT", f"/{resource}/{made['id']}", json=body | {"isActive": False})
    assert same_name["isActive"] is False
    assert made["id"] in [r["id"] for r in world.employee.get(f"/{resource}")]


def test_deactivated_setup_data_is_kept_but_not_offered(world):
    gid = world.at("IN_PROGRESS")
    world.admin.request("PUT", f"/categories/{world.cat.id}", json={"name": "Equipment", "isActive": False})
    assert world.employee.get(f"/grievances/{gid}")["category"]["name"] == "Equipment"
    assert world.submit(expect=422)["field"] == "categoryId"
    world.admin.request("PUT", f"/departments/{world.dept.id}", json={"code": "PRD", "name": "Production", "isActive": False})
    world.admin.request("PUT", f"/users/{world.other.id}", json=user_input(world, world.other, role="employee"))
    assert world.admin.post("/users", 422, **user_input(world))["field"] == "departmentId"


def test_setup_counts(world):
    world.at("IN_PROGRESS")
    world.at("CLOSED")
    [d] = [d for d in world.admin.get("/departments") if d["code"] == "PRD"]
    assert (d["employeeCount"], d["handlerCount"], d["openGrievances"]) == (6, 2, 1)
    [c] = world.admin.get("/categories")
    assert (c["grievanceCount"], c["openGrievances"]) == (2, 1)


# ---- Submitting and lists


@pytest.mark.parametrize(
    ("changes", "field"),
    [
        ({"title": "Short"}, "title"),
        ({"title": "x" * 101}, "title"),
        ({"description": "Too short"}, "description"),
        ({"priority": "URGENT"}, "priority"),
        ({"categoryId": ""}, "categoryId"),
        ({"departmentId": "11111111-1111-1111-1111-111111111111"}, "departmentId"),
        ({"isConfidential": "perhaps"}, "isConfidential"),
    ],
)
def test_submission_errors_name_the_field(world, changes, field):
    assert world.submit(expect=422, **changes)["field"] == field


def test_submission(world):
    g = world.submit(title="  Conveyor <b>stops</b> again  ")
    year = datetime.now(ZoneInfo("Asia/Kolkata")).year
    assert g["reference"] == f"AGR-{year}-0001" and world.submit()["reference"] == f"AGR-{year}-0002"
    assert (g["title"], g["status"], g["timeline"][0]["type"]) == ("Conveyor <b>stops</b> again", "SUBMITTED", "SUBMITTED")


def test_filters_sorting_and_pages(world):
    a = world.submit(title="Alpha problem here", priority="LOW")["id"]
    b = world.submit(world.other, title="Bravo problem here", priority="CRITICAL")["id"]
    c = world.at("IN_PROGRESS", title="Charlie problem 100% here", priority="MEDIUM")
    ids = lambda **p: [g["id"] for g in world.admin.get("/grievances", **p)["items"]]  # noqa: E731
    assert ids() == [c, b, a]
    assert ids(sort="priority", direction="asc") == [a, c, b]
    assert ids(sort="title", direction="asc") == [a, b, c]
    assert ids(sort="status", direction="desc") == [c, b, a]
    assert ids(sort="dueAt", direction="asc") == [b, c, a]
    assert ids(status="awaiting_assignment") == [b, a] and ids(status="open", priority="LOW") == [a]
    assert ids(status="completed") == [] and ids(status="IN_PROGRESS") == [c]
    assert ids(handlerId="unassigned") == [b, a] and ids(handlerId=world.handler.id) == [c]
    assert ids(search="problem BRAVO") == [b] and ids(search="0%") == [c] and ids(search="hari") == [c]
    page = world.admin.get("/grievances", page=2, pageSize=2)
    assert {k: page[k] for k in ("total", "page", "pageSize", "totalPages")} == {"total": 3, "page": 2, "pageSize": 2, "totalPages": 2}
    assert [g["id"] for g in page["items"]] == [a]
    assert world.admin.get("/grievances", page=99, pageSize=2)["page"] == 2
    world.admin.get("/grievances", 422, sort="employeeId")
    world.admin.get("/grievances", 422, pageSize=1000)


# ---- Analytics


@pytest.fixture
def numbers(world):
    """Known grievances: one open, one overdue, one on time, one late, one rejected."""
    now = datetime.now(UTC)
    world.at("SUBMITTED", priority="LOW")
    late_open = world.at("IN_PROGRESS")
    world.edit(Grievance, late_open, created_at=now - timedelta(days=9), due_at=now - timedelta(days=4))
    on_time, late = world.at("CLOSED"), world.at("RESOLVED", by=world.other)
    world.edit(
        Grievance, on_time, created_at=now - timedelta(days=40), due_at=now - timedelta(days=35), resolved_at=now - timedelta(days=38)
    )
    world.edit(Grievance, late, created_at=now - timedelta(days=20), due_at=now - timedelta(days=15), resolved_at=now - timedelta(days=12))
    world.at("REJECTED")
    return world


def test_totals_follow_what_each_person_can_see(numbers):
    t = numbers.admin.get("/analytics/me")
    assert (t["total"], t["open"], t["overdue"], t["resolved"], t["rejected"], t["unassigned"]) == (5, 2, 1, 2, 1, 1)
    assert t["byStatus"]["IN_PROGRESS"] == 1 and len(t["byStatus"]) == 9
    assert numbers.employee.get("/analytics/me")["total"] == 4
    assert numbers.handler.get("/analytics/me")["total"] == 3
    assert numbers.admin.get("/grievances", status="open", overdue=True)["total"] == t["overdue"]


def test_dashboard(numbers):
    d = numbers.admin.get("/analytics/dashboard")
    assert d["newThisWeek"] == 2
    assert d["openByPriority"] == {"LOW": 1, "MEDIUM": 0, "HIGH": 1, "CRITICAL": 0}
    assert d["byDepartment"] == [
        {"id": str(numbers.dept.id), "name": "Production", "total": 5, "open": 2, "overdue": 1, "resolved": 2, "rejected": 1}
    ]
    assert len(d["trend"]) == 6 and sum(b["submitted"] for b in d["trend"]) == 5 and sum(b["resolved"] for b in d["trend"]) == 2


def test_report(numbers):
    today = datetime.now(ZoneInfo("Asia/Kolkata")).date()
    r = numbers.admin.get("/analytics/report", **{"from": str(today - timedelta(days=60)), "to": str(today)})
    assert r["totals"]["total"] == 5 and r["avgResolutionDays"] == 5.0 and r["onTimeRate"] == 0.5
    assert {(h["name"], h["total"]) for h in r["byHandler"]} == {("Hari Handler", 3), ("Not yet assigned", 2)}
    assert sum(b["submitted"] for b in r["trend"]) == 5
    short = numbers.admin.get("/analytics/report", **{"from": str(today - timedelta(days=30)), "to": str(today), "departmentId": "all"})
    assert (len(short["trend"]), short["totals"]["total"], short["onTimeRate"]) == (31, 4, 0.0)
    # Resolved in the period, though submitted before it.
    recent = numbers.admin.get("/analytics/report", **{"from": str(today - timedelta(days=15)), "to": str(today)})
    assert sum(b["resolved"] for b in recent["trend"]) == 1 and recent["avgResolutionDays"] is None
    numbers.admin.get("/analytics/report", 422, **{"from": str(today), "to": "2020-01-01"})


def test_report_days_follow_the_organisations_clock(world):
    gid = world.at("SUBMITTED")
    # 20:00 UTC on the 1st is already the 2nd in Hyderabad.
    world.edit(Grievance, gid, created_at=datetime(2026, 6, 1, 20, tzinfo=UTC), due_at=datetime(2026, 6, 6, tzinfo=UTC))
    r = world.admin.get("/analytics/report", **{"from": "2026-06-02", "to": "2026-06-02"})
    assert [(b["period"], b["submitted"]) for b in r["trend"]] == [("2026-06-02", 1)]


def test_workload(numbers):
    busy, idle = numbers.admin.get("/assignments/workload")
    assert (busy["handler"]["fullName"], busy["open"], busy["inProgress"], busy["overdue"], busy["completed"]) == (
        "Hari Handler",
        1,
        1,
        1,
        2,
    )
    assert (idle["handler"]["fullName"], idle["open"]) == ("Hema Secondhandler", 0)
    numbers.add_user("Iqbal Idle", Role.HANDLER, active=False)
    assert numbers.admin.get("/assignments/workload")[-1]["isActive"] is False


def test_activity_is_newest_first(numbers):
    items = numbers.admin.get("/activity", limit=5)
    assert len(items) == 5 and items[0]["type"] == "REJECTED"
    assert set(items[0]) == {"id", "grievanceId", "reference", "title", "type", "toStatus", "body", "actor", "at"}
