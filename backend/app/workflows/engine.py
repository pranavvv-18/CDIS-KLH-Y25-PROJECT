"""
The workflow engine. Every change to a grievance goes through this file, for
live requests and for the demo data, so the status, handler, timeline and
notifications cannot disagree.

The caller locks the grievance row and commits. Nothing here commits, so one
failure undoes the whole step.
"""

import uuid
from dataclasses import dataclass, field
from datetime import datetime

from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.core.exceptions import Conflict, Forbidden, Invalid
from app.db.models import Department, Escalation, Grievance, GrievanceEvent, InfoRequest, Notification, Resolution, User
from app.workflows.lifecycle import (
    ACTIONS,
    ESCALATION_AUTHORITIES,
    EXPLANATION_MIN_LENGTH,
    REOPEN_WINDOW,
    STATUS_LABEL,
    Action,
    EventType,
    Priority,
    Role,
    Status,
    Visibility,
    can_transition,
    due_date,
    is_open,
    reopen_until,
)

E = EventType
# Who hears about each event, besides anyone named explicitly. The person who acted never does.
NOTICES: dict[EventType, tuple[tuple[str, ...], str]] = {
    E.SUBMITTED: (("admins",), "New grievance submitted"),
    E.REVIEW_STARTED: (("employee",), "Review started"),
    E.ASSIGNED: (("employee", "handler"), "Handler assigned"),
    E.REASSIGNED: (("employee", "handler"), "Handler changed"),
    E.WORK_STARTED: (("employee",), "Work started"),
    E.PROGRESS_UPDATE: (("employee", "handler"), "Progress update"),
    E.INTERNAL_REMARK: (("handler",), "Internal remark added"),
    E.PRIORITY_CHANGED: (("handler",), "Priority changed"),
    E.INFO_REQUESTED: (("employee",), "Your response is needed"),
    E.INFO_PROVIDED: (("handler",), "Employee responded"),
    E.WORK_RESUMED: (("employee",), "Work resumed"),
    E.ESCALATED: (("admins", "employee"), "Grievance escalated"),
    E.ESCALATION_RETURNED: (("handler", "employee"), "Escalation decided"),
    E.RESOLVED: (("employee", "handler"), "Grievance resolved"),
    E.REOPENED: (("handler", "admins"), "Grievance reopened"),
    E.CLOSED: (("employee", "handler"), "Grievance closed"),
    E.REJECTED: (("employee", "handler"), "Grievance rejected"),
}


def _text(value: str | None, minimum: int, message: str, name: str) -> str:
    v = (value or "").strip()
    if len(v) < minimum:
        raise Invalid(message, name)
    return v


def _explain(value: str | None, what: str, name: str) -> str:
    return _text(value, EXPLANATION_MIN_LENGTH, f"{what} in at least {EXPLANATION_MIN_LENGTH} characters.", name)


@dataclass
class Workflow:
    """One actor working on one locked grievance at one moment."""

    db: Session
    grievance: Grievance
    actor: User
    at: datetime
    events: list[GrievanceEvent] = field(default_factory=list)

    # ---- Entry points ------------------------------------------------------

    def submit(self) -> None:
        """The first event of every grievance."""
        self._record(E.SUBMITTED, to_status=Status.SUBMITTED)

    def start_review(self) -> None:
        self._authorise(Action.START_REVIEW)
        self._move(Status.UNDER_REVIEW, E.REVIEW_STARTED)

    def assign(self, handler_id: uuid.UUID, note: str | None) -> None:
        g = self.grievance
        reassigning = g.handler_id is not None
        self._authorise(Action.REASSIGN if reassigning else Action.ASSIGN)
        # Locked, so the handler cannot be deactivated while work is being given to them.
        handler = self.db.scalar(
            select(User).where(User.id == handler_id, User.role == Role.HANDLER, User.is_active).with_for_update(read=True)
        )
        if not handler:
            raise Invalid("Choose an active handler.", "handlerId")
        if handler.id == g.employee_id:  # Possible when an employee later becomes a handler.
            raise Invalid("A handler cannot be given their own grievance.", "handlerId")
        if handler.id == g.handler_id:
            raise Conflict(f"{handler.full_name} is already handling this grievance.", "handlerId")
        department = self.db.scalar(select(Department.name).where(Department.id == handler.department_id))
        previous_id = g.handler_id
        previous = self.db.scalar(select(User.full_name).where(User.id == previous_id)) if reassigning else None
        self._close_info_request()
        self._close_escalation(Action.REASSIGN)
        if g.status == Status.SUBMITTED:  # Assigning directly still records the review step.
            self._move(Status.UNDER_REVIEW, E.REVIEW_STARTED)
        g.handler_id = handler.id
        if reassigning:
            event, body = E.REASSIGNED, f"Moved from {previous} to {handler.full_name}, {department}."
        else:
            event, body = E.ASSIGNED, f"Assigned to {handler.full_name}, {department}."
        details = {"body": body, "internal_note": (note or "").strip() or None, "also_notify": {previous_id} - {None}}
        if g.status == Status.ASSIGNED:
            self._record(event, **details)
        else:
            self._move(Status.ASSIGNED, event, **details)

    def start_work(self) -> None:
        self._authorise(Action.START_WORK)
        self._move(Status.IN_PROGRESS, E.WORK_STARTED)

    def request_info(self, question: str) -> None:
        self._authorise(Action.REQUEST_INFO)
        question = _text(question, 10, "Ask the question in at least 10 characters.", "question")
        self.db.add(InfoRequest(grievance_id=self.grievance.id, question=question, requested_by_id=self.actor.id, requested_at=self.at))
        self._move(Status.PENDING_EMPLOYEE, E.INFO_REQUESTED, body=question)

    def provide_info(self, message: str) -> None:
        self._authorise(Action.PROVIDE_INFO)
        message = _text(message, 5, "Write a response of at least 5 characters.", "message")
        self._close_info_request(answered=True)
        self._move(Status.IN_PROGRESS, E.INFO_PROVIDED, body=message)

    def resume_work(self, note: str) -> None:
        self._authorise(Action.RESUME_WORK)
        note = _explain(note, "Say why work can continue without a response", "note")
        self._close_info_request()
        self._move(Status.IN_PROGRESS, E.WORK_RESUMED, body="Work resumed without a response.", internal_note=note)

    def escalate(self, authority: str, reason: str) -> None:
        self._authorise(Action.ESCALATE)
        if authority not in ESCALATION_AUTHORITIES:
            raise Invalid("Choose who should decide.", "authority")
        reason = _explain(reason, "Explain why this needs escalation", "reason")
        self._close_info_request()
        self.db.add(
            Escalation(grievance_id=self.grievance.id, authority=authority, reason=reason, raised_by_id=self.actor.id, raised_at=self.at)
        )
        self._move(Status.ESCALATED, E.ESCALATED, body=f"Referred for a decision. Authority: {authority}.", internal_note=reason)

    def return_escalation(self, direction: str) -> None:
        self._authorise(Action.RETURN_ESCALATION)
        direction = _explain(direction, "Give the handler a direction", "direction")
        self._close_escalation(Action.RETURN_ESCALATION)
        body = "A decision was made and the handler is continuing the work."
        self._move(Status.IN_PROGRESS, E.ESCALATION_RETURNED, body=body, internal_note=direction)

    def resolve(self, summary: str, action_taken: str) -> None:
        self._authorise(Action.RESOLVE)
        summary = _text(summary, 10, "Summarise the outcome in at least 10 characters.", "summary")
        action_taken = _text(action_taken, 10, "Describe the action taken in at least 10 characters.", "actionTaken")
        self._close_escalation(Action.RESOLVE)
        self.db.add(
            Resolution(
                grievance_id=self.grievance.id,
                summary=summary,
                action_taken=action_taken,
                resolved_by_id=self.actor.id,
                resolved_at=self.at,
            )
        )
        self.grievance.resolved_at = self.at
        self._move(Status.RESOLVED, E.RESOLVED, body=summary)

    def reopen(self, reason: str) -> None:
        self._authorise(Action.REOPEN)
        reason = _explain(reason, "Say what is still wrong", "reason")
        g = self.grievance
        handler_available = self.db.scalar(
            select(User.id).where(User.id == g.handler_id, User.role == Role.HANDLER, User.is_active).with_for_update(read=True)
        )
        self.db.execute(
            update(Resolution).where(Resolution.grievance_id == g.id, Resolution.superseded_at.is_(None)).values(superseded_at=self.at)
        )
        g.resolved_at = None
        g.target_from = self.at
        g.due_at = due_date(self.at, g.priority)
        g.reopen_count += 1
        if not handler_available:
            g.handler_id = None
        self._move(Status.ASSIGNED if handler_available else Status.UNDER_REVIEW, E.REOPENED, body=reason)

    def close(self, comment: str | None) -> None:
        self._authorise(Action.CLOSE)
        self._move(Status.CLOSED, E.CLOSED, body=(comment or "").strip() or None)

    def reject(self, reason: str) -> None:
        self._authorise(Action.REJECT)
        reason = _explain(reason, "Explain the decision to the employee", "reason")
        self._close_info_request()
        self._close_escalation(Action.REJECT)
        self.grievance.rejection_reason = reason
        self._move(Status.REJECTED, E.REJECTED, body=reason)

    def remark(self, body: str, visibility: Visibility) -> None:
        if self.actor.role == Role.EMPLOYEE:
            raise Forbidden
        self._require_open("Remarks can only be added to open grievances.")
        body = _text(body, 5, "Write at least 5 characters.", "body")
        internal = visibility == Visibility.INTERNAL
        self._record(E.INTERNAL_REMARK if internal else E.PROGRESS_UPDATE, body=body, visibility=visibility)

    def set_priority(self, priority: Priority) -> None:
        if self.actor.role != Role.ADMIN:
            raise Forbidden("Only an administrator can change the priority.")
        self._require_open("The priority of a finished grievance cannot be changed.")
        g = self.grievance
        if g.priority == priority:
            return
        body = f"Priority changed from {g.priority.capitalize()} to {priority.capitalize()}."
        g.priority = priority
        g.due_at = due_date(g.target_from, priority)
        self._record(E.PRIORITY_CHANGED, body=body)

    # ---- Rules ---------------------------------------------------------------

    def _authorise(self, action: Action) -> None:
        g, actor, rule = self.grievance, self.actor, ACTIONS[action]
        if actor.role not in rule.roles or not self._involved():
            raise Forbidden("You do not have permission to make this change.")
        if g.status not in rule.sources:
            raise Conflict(f"A grievance that is {STATUS_LABEL[g.status]} cannot be changed this way ({rule.label}).")
        if action == Action.RESOLVE:
            # Once escalated, the decision is the administrator's. Otherwise it is the handler's.
            decider = Role.ADMIN if g.status == Status.ESCALATED else Role.HANDLER
            if actor.role != decider:
                raise Forbidden("You do not have permission to make this change.")
        if action == Action.REOPEN and self.at > reopen_until(g.status, g.resolved_at):
            raise Conflict(f"A grievance can be reopened within {REOPEN_WINDOW.days} days of its resolution.")

    def _involved(self) -> bool:
        if self.actor.role == Role.ADMIN:
            return True
        owner = self.grievance.employee_id if self.actor.role == Role.EMPLOYEE else self.grievance.handler_id
        return owner == self.actor.id

    def _require_open(self, message: str) -> None:
        if not self._involved():
            raise Forbidden
        if not is_open(self.grievance.status):
            raise Conflict(message)

    # ---- Writing -------------------------------------------------------------
    # Queries flush pending changes, so each step runs its queries before it
    # touches the grievance. The database checks the row as a whole.

    def _close_info_request(self, answered: bool = False) -> None:
        self.db.execute(
            update(InfoRequest)
            .where(InfoRequest.grievance_id == self.grievance.id, InfoRequest.closed_at.is_(None))
            .values(closed_at=self.at, answered=answered)
        )

    def _close_escalation(self, outcome: Action) -> None:
        self.db.execute(
            update(Escalation)
            .where(Escalation.grievance_id == self.grievance.id, Escalation.closed_at.is_(None))
            .values(closed_at=self.at, decided_by_id=self.actor.id, outcome=outcome.value)
        )

    def _move(self, to: Status, event: EventType, **details) -> None:
        source = self.grievance.status
        if not can_transition(source, to):
            raise Conflict(f"{STATUS_LABEL[source]} cannot change to {STATUS_LABEL[to]}.")
        self.grievance.status = to
        self._record(event, from_status=source, to_status=to, **details)

    def _record(
        self,
        event_type: EventType,
        *,
        from_status: Status | None = None,
        to_status: Status | None = None,
        body: str | None = None,
        internal_note: str | None = None,
        visibility: Visibility = Visibility.PUBLIC,
        also_notify: set[uuid.UUID] = frozenset(),
    ) -> None:
        g = self.grievance
        g.updated_at = self.at
        event = GrievanceEvent(
            id=uuid.uuid4(),
            grievance_id=g.id,
            actor_id=self.actor.id,
            type=event_type,
            from_status=from_status,
            to_status=to_status,
            body=body,
            internal_note=internal_note,
            visibility=visibility,
            at=self.at,
        )
        self.db.add(event)
        self.db.flush()  # Keeps the event order when one step writes two events.
        self.events.append(event)
        self._notify(event, also_notify)

    def _notify(self, event: GrievanceEvent, also_notify: set[uuid.UUID]) -> None:
        audience, title = NOTICES[event.type]
        g = self.grievance
        people = set(also_notify)
        if "employee" in audience:
            people.add(g.employee_id)
        if "handler" in audience and g.handler_id:
            people.add(g.handler_id)
        if "admins" in audience:
            people.update(self.db.scalars(select(User.id).where(User.role == Role.ADMIN, User.is_active)))
        people.discard(self.actor.id)
        self.db.add_all(Notification(user_id=p, grievance_id=g.id, event_id=event.id, title=title, at=self.at) for p in people)
