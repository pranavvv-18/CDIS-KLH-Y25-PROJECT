from datetime import UTC, datetime, timedelta

import pytest

from app.workflows.engine import NOTICES
from app.workflows.lifecycle import (
    ACTIONS,
    OPEN_STATUSES,
    TRANSITIONS,
    EventType,
    Priority,
    Role,
    Status,
    can_transition,
    due_date,
    reopen_until,
)

NOW = datetime(2026, 12, 28, tzinfo=UTC)


def test_closed_and_rejected_are_final():
    assert not TRANSITIONS[Status.CLOSED] and not TRANSITIONS[Status.REJECTED]


def test_every_open_status_can_be_rejected():
    assert all(can_transition(s, Status.REJECTED) for s in OPEN_STATUSES)


def test_every_status_has_transitions_and_every_event_has_a_notice():
    assert set(TRANSITIONS) == set(Status)
    assert set(NOTICES) == set(EventType)


def test_only_administrators_assign_and_only_employees_reopen():
    assert ACTIONS["ASSIGN"].roles == ACTIONS["REASSIGN"].roles == (Role.ADMIN,)
    assert ACTIONS["REOPEN"].roles == ACTIONS["PROVIDE_INFO"].roles == (Role.EMPLOYEE,)


@pytest.mark.parametrize(("priority", "days"), [("CRITICAL", 2), ("HIGH", 5), ("MEDIUM", 10), ("LOW", 15)])
def test_target_days(priority, days):
    assert due_date(NOW, Priority(priority)) == NOW + timedelta(days=days)


def test_reopening_is_offered_for_14_days_after_resolution_only():
    assert reopen_until(Status.RESOLVED, NOW) == NOW + timedelta(days=14)
    assert reopen_until(Status.CLOSED, NOW) is None
