"""Grievances and everything attached to them."""

import uuid
from datetime import datetime

from sqlalchemy import BigInteger, CheckConstraint, ForeignKey, Identity, Index, Integer, String, Text, UniqueConstraint, text
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base, EnumText, IdMixin, TimestampMixin, one_of, utcnow
from app.workflows.lifecycle import EventType, Priority, Status, Visibility


def _user_fk(**kw):
    return mapped_column(ForeignKey("users.id", ondelete="RESTRICT"), **kw)


def _grievance_fk(**kw):
    return mapped_column(ForeignKey("grievances.id", ondelete="RESTRICT"), **kw)


class ReferenceCounter(Base):
    """The last AGR-YYYY-NNNN number used in each year. Updating the row locks it, so numbers cannot repeat."""

    __tablename__ = "reference_counters"

    year: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=False)
    last_value: Mapped[int]


class Grievance(IdMixin, TimestampMixin, Base):
    __tablename__ = "grievances"
    __table_args__ = (
        one_of("status", Status),
        one_of("priority", Priority),
        # The database itself refuses a record whose status and details disagree.
        CheckConstraint("status NOT IN ('SUBMITTED', 'UNDER_REVIEW') OR handler_id IS NULL", name="no_handler_before_assignment"),
        CheckConstraint(
            "status NOT IN ('ASSIGNED', 'IN_PROGRESS', 'PENDING_EMPLOYEE', 'ESCALATED', 'RESOLVED', 'CLOSED') OR handler_id IS NOT NULL",
            name="handler_after_assignment",
        ),
        CheckConstraint("(status IN ('RESOLVED', 'CLOSED')) = (resolved_at IS NOT NULL)", name="resolved_at_matches_status"),
        CheckConstraint("(status = 'REJECTED') = (rejection_reason IS NOT NULL)", name="rejection_reason_matches_status"),
        CheckConstraint("reopen_count >= 0", name="reopen_count_positive"),
        Index(None, "employee_id", "created_at"),
        Index(None, "handler_id", "status"),
        Index(None, "status", "due_at"),
        Index(None, "created_at"),
        Index(None, "resolved_at"),
        Index(None, "department_id"),
        Index(None, "location_id"),
        Index(None, "category_id"),
    )

    reference: Mapped[str] = mapped_column(String(16), unique=True)
    title: Mapped[str] = mapped_column(String(100))
    description: Mapped[str] = mapped_column(Text)
    category_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("categories.id", ondelete="RESTRICT"))
    # Where it was raised. The employee may move later, so this is not read from the user.
    department_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("departments.id", ondelete="RESTRICT"))
    location_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("locations.id", ondelete="RESTRICT"))
    employee_id: Mapped[uuid.UUID] = _user_fk()
    handler_id: Mapped[uuid.UUID | None] = _user_fk()
    priority: Mapped[Priority] = mapped_column(EnumText(Priority))
    status: Mapped[Status] = mapped_column(EnumText(Status))
    is_confidential: Mapped[bool]
    # The target counts from submission, or from the latest reopening.
    target_from: Mapped[datetime]
    # Derived from target_from and priority. Stored so lists can sort and count overdue work with an index.
    due_at: Mapped[datetime]
    resolved_at: Mapped[datetime | None]
    rejection_reason: Mapped[str | None] = mapped_column(Text)
    reopen_count: Mapped[int] = mapped_column(default=0, server_default="0")


class GrievanceEvent(IdMixin, Base):
    """The timeline. A database trigger refuses updates and deletes."""

    __tablename__ = "grievance_events"
    __table_args__ = (
        one_of("type", EventType),
        one_of("visibility", Visibility),
        Index(None, "grievance_id", "seq"),
        Index(None, "at"),
    )

    # Orders events that share a timestamp, such as review and assignment in one step.
    seq: Mapped[int] = mapped_column(BigInteger, Identity(always=True), unique=True)
    grievance_id: Mapped[uuid.UUID] = _grievance_fk()
    actor_id: Mapped[uuid.UUID] = _user_fk()
    type: Mapped[EventType] = mapped_column(EnumText(EventType))
    from_status: Mapped[Status | None] = mapped_column(EnumText(Status))
    to_status: Mapped[Status | None] = mapped_column(EnumText(Status))
    body: Mapped[str | None] = mapped_column(Text)
    internal_note: Mapped[str | None] = mapped_column(Text)
    visibility: Mapped[Visibility] = mapped_column(EnumText(Visibility))
    at: Mapped[datetime]


class Attachment(IdMixin, Base):
    """File details. The contents are in file storage under `storage_key`."""

    __tablename__ = "attachments"
    __table_args__ = (CheckConstraint("size_bytes > 0", name="size_positive"),)

    grievance_id: Mapped[uuid.UUID] = _grievance_fk(index=True)
    uploaded_by_id: Mapped[uuid.UUID] = _user_fk()
    file_name: Mapped[str] = mapped_column(String(150))
    mime_type: Mapped[str] = mapped_column(String(50))
    size_bytes: Mapped[int]
    sha256: Mapped[str] = mapped_column(String(64))
    storage_key: Mapped[str] = mapped_column(String(80), unique=True)
    uploaded_at: Mapped[datetime] = mapped_column(default=utcnow)


class InfoRequest(IdMixin, Base):
    __tablename__ = "info_requests"
    __table_args__ = (Index("uq_info_requests_open", "grievance_id", unique=True, postgresql_where=text("closed_at IS NULL")),)

    grievance_id: Mapped[uuid.UUID] = _grievance_fk(index=True)
    question: Mapped[str] = mapped_column(Text)
    requested_by_id: Mapped[uuid.UUID] = _user_fk()
    requested_at: Mapped[datetime]
    # Set when answered, or when the grievance moves on without an answer.
    closed_at: Mapped[datetime | None]
    answered: Mapped[bool] = mapped_column(default=False, server_default="false")


class Escalation(IdMixin, Base):
    __tablename__ = "escalations"
    __table_args__ = (Index("uq_escalations_open", "grievance_id", unique=True, postgresql_where=text("closed_at IS NULL")),)

    grievance_id: Mapped[uuid.UUID] = _grievance_fk(index=True)
    authority: Mapped[str] = mapped_column(String(60))
    reason: Mapped[str] = mapped_column(Text)
    raised_by_id: Mapped[uuid.UUID] = _user_fk()
    raised_at: Mapped[datetime]
    closed_at: Mapped[datetime | None]
    decided_by_id: Mapped[uuid.UUID | None] = _user_fk()
    # The action that ended it: RETURN_ESCALATION, RESOLVE, REASSIGN or REJECT.
    outcome: Mapped[str | None] = mapped_column(String(24))


class Resolution(IdMixin, Base):
    __tablename__ = "resolutions"
    __table_args__ = (Index("uq_resolutions_current", "grievance_id", unique=True, postgresql_where=text("superseded_at IS NULL")),)

    grievance_id: Mapped[uuid.UUID] = _grievance_fk(index=True)
    summary: Mapped[str] = mapped_column(Text)
    action_taken: Mapped[str] = mapped_column(Text)
    resolved_by_id: Mapped[uuid.UUID] = _user_fk()
    resolved_at: Mapped[datetime]
    # Set when the employee reopens the grievance.
    superseded_at: Mapped[datetime | None]


class Notification(IdMixin, Base):
    __tablename__ = "notifications"
    __table_args__ = (
        # One notice per person per event, whatever the code does.
        UniqueConstraint("user_id", "event_id"),
        Index(None, "user_id", "at"),
    )

    user_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    grievance_id: Mapped[uuid.UUID] = _grievance_fk(index=True)
    event_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("grievance_events.id", ondelete="RESTRICT"))
    title: Mapped[str] = mapped_column(String(80))
    at: Mapped[datetime]
    read_at: Mapped[datetime | None]
