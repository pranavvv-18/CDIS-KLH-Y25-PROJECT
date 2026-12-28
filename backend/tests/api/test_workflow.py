import pytest

from app.db.models import Escalation, InfoRequest, Resolution
from app.workflows.lifecycle import Role, Status

WHO = ("employee", "handler", "admin")
FIELDS = {
    "START_REVIEW": {},
    "START_WORK": {},
    "REJECT": {"reason": "This is a duplicate of an earlier grievance."},
    "REQUEST_INFO": {"question": "Which shift does it happen on?"},
    "PROVIDE_INFO": {"message": "On the second shift."},
    "RESUME_WORK": {"note": "The answer is no longer needed for the repair."},
    "ESCALATE": {"authority": "Safety committee", "reason": "Needs a purchase above my limit."},
    "RETURN_ESCALATION": {"direction": "Approved. Please continue with the repair."},
    "RESOLVE": {"summary": "The sensor was replaced.", "actionTaken": "Fitted a new sensor and tested it."},
    "REOPEN": {"reason": "It stopped again this morning."},
    "CLOSE": {"comment": None},
}
# The whole table from docs/PERMISSIONS.md: (action, status, role) -> new status. Anything else must be refused.
ALLOWED = {
    ("START_REVIEW", "SUBMITTED", "admin"): "UNDER_REVIEW",
    ("START_WORK", "ASSIGNED", "handler"): "IN_PROGRESS",
    ("REQUEST_INFO", "IN_PROGRESS", "handler"): "PENDING_EMPLOYEE",
    ("PROVIDE_INFO", "PENDING_EMPLOYEE", "employee"): "IN_PROGRESS",
    ("RESUME_WORK", "PENDING_EMPLOYEE", "handler"): "IN_PROGRESS",
    ("ESCALATE", "ASSIGNED", "handler"): "ESCALATED",
    ("ESCALATE", "IN_PROGRESS", "handler"): "ESCALATED",
    ("ESCALATE", "PENDING_EMPLOYEE", "handler"): "ESCALATED",
    ("RETURN_ESCALATION", "ESCALATED", "admin"): "IN_PROGRESS",
    ("RESOLVE", "IN_PROGRESS", "handler"): "RESOLVED",
    ("RESOLVE", "ESCALATED", "admin"): "RESOLVED",
    ("REOPEN", "RESOLVED", "employee"): "ASSIGNED",
    ("CLOSE", "RESOLVED", "employee"): "CLOSED",
    ("CLOSE", "RESOLVED", "admin"): "CLOSED",
    **{
        ("REJECT", s, "admin"): "REJECTED"
        for s in ("SUBMITTED", "UNDER_REVIEW", "ASSIGNED", "IN_PROGRESS", "PENDING_EMPLOYEE", "ESCALATED")
    },
}


@pytest.mark.parametrize("status", [s.value for s in Status])
def test_every_action_by_every_role(world, status):
    """11 actions x 3 roles from this status. Refused ones must change nothing."""
    gid = world.at(status)
    before = world.admin.get(f"/grievances/{gid}")
    can_view = {"employee": True, "admin": True, "handler": before["handler"] is not None}
    for action, fields in FIELDS.items():
        for who in WHO:
            person = getattr(world, who)
            if (action, status, who) in ALLOWED:
                continue
            r = person.client.post(
                f"/api/v1/grievances/{gid}/actions", json={"type": action, **fields}, headers={"Authorization": f"Bearer {person.token}"}
            )
            expected = (403, 409) if can_view[who] else (404,)
            assert r.status_code in expected, f"{who} {action} from {status}: {r.status_code}"
    after = world.admin.get(f"/grievances/{gid}")
    assert before == after


@pytest.mark.parametrize(("action", "status", "who"), ALLOWED)
def test_allowed_actions(world, action, status, who):
    gid = world.at(status)
    events = len(world.admin.get(f"/grievances/{gid}")["timeline"])
    g = getattr(world, who).act(gid, action, **FIELDS[action])
    assert g["status"] == ALLOWED[action, status, who]
    timeline = world.admin.get(f"/grievances/{gid}")["timeline"]
    assert len(timeline) == events + 1
    last = timeline[-1]
    assert (last["fromStatus"], last["toStatus"], last["actor"]["id"]) == (status, g["status"], getattr(world, who).id)


# ---- Assignment


def test_direct_assignment_records_the_review_step(world):
    gid = world.submit()["id"]
    g = world.assign(gid, note="Please start today.")
    assert [e["type"] for e in g["timeline"]] == ["SUBMITTED", "REVIEW_STARTED", "ASSIGNED"]
    assert g["timeline"][-1]["body"] == "Assigned to Hari Handler, Production."
    assert g["timeline"][-1]["internalNote"] == "Please start today."
    assert g["handler"]["department"]["name"] == "Production"


@pytest.mark.parametrize("status", ["ASSIGNED", "IN_PROGRESS", "PENDING_EMPLOYEE", "ESCALATED"])
def test_reassignment(world, status):
    gid = world.at(status)
    g = world.assign(gid, world.handler2)
    assert (g["status"], g["handler"]["id"], g["infoRequest"], g["escalation"]) == ("ASSIGNED", world.handler2.id, None, None)
    assert g["timeline"][-1]["type"] == "REASSIGNED"
    assert g["timeline"][-1]["body"] == "Moved from Hari Handler to Hema Secondhandler, Production."


@pytest.mark.parametrize("status", ["RESOLVED", "CLOSED", "REJECTED"])
def test_finished_grievances_cannot_be_assigned(world, status):
    world.assign(world.at(status), world.handler2, status=409)


def test_only_active_handlers_are_assigned(world):
    gid = world.at("UNDER_REVIEW")
    inactive = world.add_user("Ivan Inactive", Role.HANDLER, active=False)
    for wrong in (str(inactive.id), world.employee.id, world.admin.id, "11111111-1111-1111-1111-111111111111"):
        r = world.admin.request("PUT", f"/grievances/{gid}/assignment", 422, json={"handlerId": wrong, "note": None})
        assert r["field"] == "handlerId"
    world.assign(gid)
    world.assign(gid, status=409)


def test_a_handler_is_not_given_their_own_grievance(world):
    gid = world.at("UNDER_REVIEW")
    body = {"role": "handler", "fullName": world.employee.name, "email": world.employee.email, "employeeCode": world.employee.code}
    body |= {"designation": "Tester", "departmentId": str(world.dept.id), "locationId": str(world.loc.id)}
    world.admin.request("PUT", f"/users/{world.employee.id}", json=body)
    world.assign(gid, world.employee, status=422)


# ---- Rules inside steps


@pytest.mark.parametrize(
    ("status", "who", "action", "changes", "field"),
    [
        ("SUBMITTED", "admin", "REJECT", {"reason": "No."}, "reason"),
        ("IN_PROGRESS", "handler", "ESCALATE", {"reason": " too short     "}, "reason"),
        ("IN_PROGRESS", "handler", "ESCALATE", {"authority": "My friend"}, "authority"),
        ("IN_PROGRESS", "handler", "REQUEST_INFO", {"question": "Why?"}, "question"),
        ("IN_PROGRESS", "handler", "RESOLVE", {"summary": "Done"}, "summary"),
        ("IN_PROGRESS", "handler", "RESOLVE", {"actionTaken": ""}, "actionTaken"),
        ("PENDING_EMPLOYEE", "employee", "PROVIDE_INFO", {"message": "Yes"}, "message"),
        ("PENDING_EMPLOYEE", "handler", "RESUME_WORK", {"note": "ok"}, "note"),
        ("ESCALATED", "admin", "RETURN_ESCALATION", {"direction": "Go on"}, "direction"),
        ("RESOLVED", "employee", "REOPEN", {"reason": "Not fixed"}, "reason"),
    ],
)
def test_explanations_are_required(world, status, who, action, changes, field):
    gid = world.at(status)
    r = getattr(world, who).act(gid, action, 422, **FIELDS[action] | changes)
    assert r["field"] == field
    assert world.admin.get(f"/grievances/{gid}")["status"] == status


def test_missing_and_unknown_actions(world):
    gid = world.at("SUBMITTED")
    assert world.admin.act(gid, "MAKE_IT_SO", 422)["field"] == "type"
    world.admin.post(f"/grievances/{gid}/actions", 422)
    assert world.admin.act(gid, "REJECT", 422)["field"] == "reason"
    world.admin.request("POST", f"/grievances/{gid}/actions", 400, content=b"{oops")
    world.admin.request("PATCH", f"/grievances/{gid}", 422, json={"status": "CLOSED"})


def test_reopening_within_14_days(world):
    gid = world.at("RESOLVED")
    world.age(gid, days=13, hours=23, minutes=59)
    g = world.employee.act(gid, "REOPEN", **FIELDS["REOPEN"])
    assert (g["status"], g["reopenCount"], g["resolution"], g["resolvedAt"]) == ("ASSIGNED", 1, None, None)
    assert g["handler"]["id"] == world.handler.id
    assert g["dueAt"] > g["createdAt"]


def test_reopening_after_14_days_is_refused(world):
    gid = world.at("RESOLVED")
    world.age(gid, days=14, seconds=1)
    assert "14 days" in world.employee.act(gid, "REOPEN", 409, **FIELDS["REOPEN"])["message"]
    world.employee.act(gid, "CLOSE", comment=None)


def test_reopening_goes_to_review_when_the_handler_left(world):
    gid = world.at("RESOLVED")
    world.admin.request("PATCH", f"/users/{world.handler.id}", json={"isActive": False})
    g = world.employee.act(gid, "REOPEN", **FIELDS["REOPEN"])
    assert (g["status"], g["handler"]) == ("UNDER_REVIEW", None)
    world.assign(gid, world.handler2)


def test_history_is_kept_when_a_grievance_is_reopened(world, db):
    gid = world.at("RESOLVED")
    world.employee.act(gid, "REOPEN", **FIELDS["REOPEN"])
    world.handler.act(gid, "START_WORK")
    g = world.handler.act(gid, "RESOLVE", summary="Replaced the wiring too.", actionTaken="Rewired the panel and tested it.")
    assert g["resolution"]["summary"] == "Replaced the wiring too."
    assert db.query(Resolution).count() == 2


def test_info_and_escalation_records(world, db):
    gid = world.at("PENDING_EMPLOYEE")
    assert world.employee.get(f"/grievances/{gid}")["infoRequest"]["requestedBy"]["fullName"] == "Hari Handler"
    world.employee.act(gid, "PROVIDE_INFO", **FIELDS["PROVIDE_INFO"])
    world.handler.act(gid, "ESCALATE", **FIELDS["ESCALATE"])
    g = world.admin.act(gid, "RETURN_ESCALATION", **FIELDS["RETURN_ESCALATION"])
    assert g["infoRequest"] is None and g["escalation"] is None
    assert db.query(InfoRequest).one().answered is True
    assert db.query(Escalation).one().outcome == "RETURN_ESCALATION"


def test_remarks(world):
    gid = world.at("IN_PROGRESS")
    path = f"/grievances/{gid}/remarks"
    world.employee.post(path, 403, body="May I write here?", visibility="PUBLIC")
    world.handler.post(path, 422, body="Hi", visibility="PUBLIC")
    world.admin.post(path, body="Noted by the administrator.", visibility="INTERNAL")
    world.handler.act(gid, "RESOLVE", **FIELDS["RESOLVE"])
    world.handler.post(path, 409, body="One more thing to add.", visibility="PUBLIC")


def test_priority_moves_the_target_date(world):
    gid = world.at("IN_PROGRESS")
    before = world.admin.get(f"/grievances/{gid}")
    g = world.admin.request("PATCH", f"/grievances/{gid}", json={"priority": "CRITICAL"})
    assert g["dueAt"] < before["dueAt"]
    assert g["timeline"][-1]["body"] == "Priority changed from High to Critical."
    same = world.admin.request("PATCH", f"/grievances/{gid}", json={"priority": "CRITICAL"})
    assert len(same["timeline"]) == len(g["timeline"])
    world.admin.request("PATCH", f"/grievances/{world.at('CLOSED')}", 409, json={"priority": "LOW"})


# ---- Notifications


def test_each_step_notifies_the_right_people(world):
    people = {p: getattr(world, p) for p in ("employee", "handler", "handler2", "admin", "admin2")}
    seen = {}

    def new():
        """Titles that arrived since the last call."""
        fresh = {}
        for name, person in people.items():
            titles = [n["title"] for n in person.get("/notifications")]
            if len(titles) > seen.get(name, 0):
                fresh[name] = sorted(titles[: len(titles) - seen.get(name, 0)])
            seen[name] = len(titles)
        return fresh

    gid = world.submit()["id"]
    assert new() == {"admin": ["New grievance submitted"], "admin2": ["New grievance submitted"]}
    world.assign(gid)
    assert new() == {"employee": ["Handler assigned", "Review started"], "handler": ["Handler assigned"]}
    world.handler.act(gid, "START_WORK")
    assert new() == {"employee": ["Work started"]}
    world.handler.post(f"/grievances/{gid}/remarks", body="Parts are ordered.", visibility="PUBLIC")
    assert new() == {"employee": ["Progress update"]}
    world.handler.post(f"/grievances/{gid}/remarks", body="Second failure.", visibility="INTERNAL")
    assert new() == {}
    world.handler.act(gid, "REQUEST_INFO", **FIELDS["REQUEST_INFO"])
    assert new() == {"employee": ["Your response is needed"]}
    world.employee.act(gid, "PROVIDE_INFO", **FIELDS["PROVIDE_INFO"])
    assert new() == {"handler": ["Employee responded"]}
    world.handler.act(gid, "ESCALATE", **FIELDS["ESCALATE"])
    assert new() == {k: ["Grievance escalated"] for k in ("employee", "admin", "admin2")}
    world.admin.act(gid, "RETURN_ESCALATION", **FIELDS["RETURN_ESCALATION"])
    assert new() == {k: ["Escalation decided"] for k in ("employee", "handler")}
    world.assign(gid, world.handler2)
    assert new() == {k: ["Handler changed"] for k in ("employee", "handler", "handler2")}
    world.handler2.act(gid, "START_WORK")
    new()
    world.handler2.act(gid, "RESOLVE", **FIELDS["RESOLVE"])
    assert new() == {"employee": ["Grievance resolved"]}
    world.employee.act(gid, "REOPEN", **FIELDS["REOPEN"])
    assert new() == {k: ["Grievance reopened"] for k in ("handler2", "admin", "admin2")}
    world.admin.act(gid, "REJECT", **FIELDS["REJECT"])
    assert new() == {k: ["Grievance rejected"] for k in ("employee", "handler2")}
