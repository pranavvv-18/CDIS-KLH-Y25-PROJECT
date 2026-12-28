"""Notifications, activity and analytics."""

import uuid
from datetime import date

from pydantic import model_validator

from app.schemas.common import Filter, In, Out, Timestamp, UserRef
from app.workflows.lifecycle import EventType, Priority, Status


class NotificationOut(Out):
    id: uuid.UUID
    grievance_id: uuid.UUID
    reference: str
    type: EventType
    title: str
    body: str
    at: Timestamp
    is_read: bool


class ActivityItem(Out):
    id: uuid.UUID
    grievance_id: uuid.UUID
    reference: str
    title: str
    type: EventType
    to_status: Status | None
    body: str | None
    actor: UserRef
    at: Timestamp


class Totals(Out):
    total: int
    open: int
    overdue: int
    resolved: int
    rejected: int
    unassigned: int
    pending_employee: int
    escalated: int
    by_status: dict[Status, int]


class BreakdownRow(Out):
    id: str
    name: str
    total: int
    open: int
    overdue: int
    resolved: int
    rejected: int


class TrendBucket(Out):
    period: date
    label: str
    submitted: int
    resolved: int
    avg_days: float | None


class AdminDashboard(Out):
    totals: Totals
    new_this_week: int
    open_by_priority: dict[Priority, int]
    by_department: list[BreakdownRow]
    by_category: list[BreakdownRow]
    trend: list[TrendBucket]


class ReportParams(In):
    from_: date
    to: date
    department_id: Filter[uuid.UUID] = None
    category_id: Filter[uuid.UUID] = None

    model_config = {"alias_generator": lambda n: {"from_": "from", "department_id": "departmentId", "category_id": "categoryId"}.get(n, n)}

    @model_validator(mode="after")
    def check_range(self):
        if self.from_ > self.to:
            raise ValueError("The start date must be on or before the end date.")
        if (self.to - self.from_).days > 3660:
            raise ValueError("Choose a range of ten years or less.")
        return self


class Report(Out):
    params: dict[str, str]
    totals: Totals
    by_priority: dict[Priority, int]
    by_department: list[BreakdownRow]
    by_category: list[BreakdownRow]
    by_location: list[BreakdownRow]
    by_handler: list[BreakdownRow]
    trend: list[TrendBucket]
    avg_resolution_days: float | None
    on_time_rate: float | None
