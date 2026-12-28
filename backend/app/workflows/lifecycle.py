"""
Grievance lifecycle: which status changes exist, who may make them, and how
target dates work. A server-side port of `frontend/src/lib/lifecycle.ts`.

  SUBMITTED -> UNDER_REVIEW -> ASSIGNED -> IN_PROGRESS -> RESOLVED -> CLOSED
  IN_PROGRESS <-> PENDING_EMPLOYEE, IN_PROGRESS <-> ESCALATED
  REJECTED ends any open grievance. RESOLVED can be reopened for 14 days.
"""

from dataclasses import dataclass
from datetime import datetime, timedelta
from enum import StrEnum


class Role(StrEnum):
    EMPLOYEE = "employee"
    HANDLER = "handler"
    ADMIN = "admin"


class Status(StrEnum):
    SUBMITTED = "SUBMITTED"
    UNDER_REVIEW = "UNDER_REVIEW"
    ASSIGNED = "ASSIGNED"
    IN_PROGRESS = "IN_PROGRESS"
    PENDING_EMPLOYEE = "PENDING_EMPLOYEE"
    ESCALATED = "ESCALATED"
    RESOLVED = "RESOLVED"
    CLOSED = "CLOSED"
    REJECTED = "REJECTED"


class Priority(StrEnum):
    LOW = "LOW"
    MEDIUM = "MEDIUM"
    HIGH = "HIGH"
    CRITICAL = "CRITICAL"


class Visibility(StrEnum):
    PUBLIC = "PUBLIC"
    INTERNAL = "INTERNAL"


class EventType(StrEnum):
    SUBMITTED = "SUBMITTED"
    REVIEW_STARTED = "REVIEW_STARTED"
    ASSIGNED = "ASSIGNED"
    REASSIGNED = "REASSIGNED"
    WORK_STARTED = "WORK_STARTED"
    PROGRESS_UPDATE = "PROGRESS_UPDATE"
    INTERNAL_REMARK = "INTERNAL_REMARK"
    PRIORITY_CHANGED = "PRIORITY_CHANGED"
    INFO_REQUESTED = "INFO_REQUESTED"
    INFO_PROVIDED = "INFO_PROVIDED"
    WORK_RESUMED = "WORK_RESUMED"
    ESCALATED = "ESCALATED"
    ESCALATION_RETURNED = "ESCALATION_RETURNED"
    RESOLVED = "RESOLVED"
    REOPENED = "REOPENED"
    CLOSED = "CLOSED"
    REJECTED = "REJECTED"


class Action(StrEnum):
    START_REVIEW = "START_REVIEW"
    ASSIGN = "ASSIGN"
    REASSIGN = "REASSIGN"
    START_WORK = "START_WORK"
    REQUEST_INFO = "REQUEST_INFO"
    PROVIDE_INFO = "PROVIDE_INFO"
    RESUME_WORK = "RESUME_WORK"
    ESCALATE = "ESCALATE"
    RETURN_ESCALATION = "RETURN_ESCALATION"
    RESOLVE = "RESOLVE"
    REOPEN = "REOPEN"
    CLOSE = "CLOSE"
    REJECT = "REJECT"


STATUS_LABEL = {
    Status.SUBMITTED: "Submitted",
    Status.UNDER_REVIEW: "Under Review",
    Status.ASSIGNED: "Assigned",
    Status.IN_PROGRESS: "In Progress",
    Status.PENDING_EMPLOYEE: "Pending Employee Response",
    Status.ESCALATED: "Escalated",
    Status.RESOLVED: "Resolved",
    Status.CLOSED: "Closed",
    Status.REJECTED: "Rejected",
}

# Demonstration targets in days. Not AEL policy.
TARGET_DAYS = {Priority.CRITICAL: 2, Priority.HIGH: 5, Priority.MEDIUM: 10, Priority.LOW: 15}
REOPEN_WINDOW = timedelta(days=14)
EXPLANATION_MIN_LENGTH = 15
ESCALATION_AUTHORITIES = ("Department head", "HR grievance committee", "Safety committee", "Senior management review")

OPEN_STATUSES = (
    Status.SUBMITTED,
    Status.UNDER_REVIEW,
    Status.ASSIGNED,
    Status.IN_PROGRESS,
    Status.PENDING_EMPLOYEE,
    Status.ESCALATED,
)
STATUS_GROUPS = {
    "open": OPEN_STATUSES,
    "awaiting_assignment": (Status.SUBMITTED, Status.UNDER_REVIEW),
    "completed": (Status.RESOLVED, Status.CLOSED),
}

S = Status
TRANSITIONS: dict[Status, frozenset[Status]] = {
    S.SUBMITTED: frozenset({S.UNDER_REVIEW, S.REJECTED}),
    S.UNDER_REVIEW: frozenset({S.ASSIGNED, S.REJECTED}),
    S.ASSIGNED: frozenset({S.IN_PROGRESS, S.ESCALATED, S.REJECTED}),
    S.IN_PROGRESS: frozenset({S.ASSIGNED, S.PENDING_EMPLOYEE, S.ESCALATED, S.RESOLVED, S.REJECTED}),
    S.PENDING_EMPLOYEE: frozenset({S.ASSIGNED, S.IN_PROGRESS, S.ESCALATED, S.REJECTED}),
    S.ESCALATED: frozenset({S.ASSIGNED, S.IN_PROGRESS, S.RESOLVED, S.REJECTED}),
    S.RESOLVED: frozenset({S.CLOSED, S.ASSIGNED, S.UNDER_REVIEW}),
    S.CLOSED: frozenset(),
    S.REJECTED: frozenset(),
}


@dataclass(frozen=True)
class ActionRule:
    label: str
    sources: tuple[Status, ...]
    roles: tuple[Role, ...]


ACTIONS: dict[Action, ActionRule] = {
    Action.START_REVIEW: ActionRule("start review", (S.SUBMITTED,), (Role.ADMIN,)),
    Action.ASSIGN: ActionRule("assign handler", (S.SUBMITTED, S.UNDER_REVIEW), (Role.ADMIN,)),
    Action.REASSIGN: ActionRule("reassign", (S.ASSIGNED, S.IN_PROGRESS, S.PENDING_EMPLOYEE, S.ESCALATED), (Role.ADMIN,)),
    Action.START_WORK: ActionRule("start work", (S.ASSIGNED,), (Role.HANDLER,)),
    Action.REQUEST_INFO: ActionRule("request information", (S.IN_PROGRESS,), (Role.HANDLER,)),
    Action.PROVIDE_INFO: ActionRule("send response", (S.PENDING_EMPLOYEE,), (Role.EMPLOYEE,)),
    Action.RESUME_WORK: ActionRule("resume without response", (S.PENDING_EMPLOYEE,), (Role.HANDLER,)),
    Action.ESCALATE: ActionRule("escalate", (S.ASSIGNED, S.IN_PROGRESS, S.PENDING_EMPLOYEE), (Role.HANDLER,)),
    Action.RETURN_ESCALATION: ActionRule("return with direction", (S.ESCALATED,), (Role.ADMIN,)),
    # Which role may resolve depends on the status; see permission_error in engine.py.
    Action.RESOLVE: ActionRule("record resolution", (S.IN_PROGRESS, S.ESCALATED), (Role.HANDLER, Role.ADMIN)),
    Action.REOPEN: ActionRule("reopen", (S.RESOLVED,), (Role.EMPLOYEE,)),
    Action.CLOSE: ActionRule("close grievance", (S.RESOLVED,), (Role.EMPLOYEE, Role.ADMIN)),
    Action.REJECT: ActionRule("reject", OPEN_STATUSES, (Role.ADMIN,)),
}


def is_open(status: Status) -> bool:
    return status in OPEN_STATUSES


def can_transition(source: Status, target: Status) -> bool:
    return target in TRANSITIONS[source]


def due_date(target_from: datetime, priority: Priority) -> datetime:
    return target_from + timedelta(days=TARGET_DAYS[priority])


def reopen_until(status: Status, resolved_at: datetime | None) -> datetime | None:
    return resolved_at + REOPEN_WINDOW if status == Status.RESOLVED and resolved_at else None
