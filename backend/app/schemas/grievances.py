import uuid
from typing import Annotated, Literal

from pydantic import Field

from app.schemas.common import Filter, In, LongText, NamedRef, Out, Timestamp, UserRef, cleaned
from app.workflows.lifecycle import EventType, Priority, Status, Visibility


class EmployeeRef(UserRef):
    employee_code: str | None
    withheld: bool


class HandlerRef(UserRef):
    designation: str
    department: NamedRef


class GrievanceSummary(Out):
    id: uuid.UUID
    reference: str
    title: str
    status: Status
    priority: Priority
    category: NamedRef
    department: NamedRef
    location: NamedRef
    employee: EmployeeRef
    handler: HandlerRef | None
    is_confidential: bool
    attachment_count: int
    created_at: Timestamp
    updated_at: Timestamp
    due_at: Timestamp
    is_overdue: bool
    resolved_at: Timestamp | None


class AttachmentOut(Out):
    id: uuid.UUID
    file_name: str
    mime_type: str
    size_bytes: int
    uploaded_at: Timestamp
    uploaded_by: UserRef


class TimelineEventOut(Out):
    id: uuid.UUID
    type: EventType
    from_status: Status | None
    to_status: Status | None
    body: str | None
    internal_note: str | None
    visibility: Visibility
    actor: UserRef
    at: Timestamp


class InfoRequestOut(Out):
    question: str
    requested_by: UserRef
    requested_at: Timestamp


class EscalationOut(Out):
    authority: str
    reason: str | None
    raised_by: UserRef
    raised_at: Timestamp


class ResolutionOut(Out):
    summary: str
    action_taken: str
    resolved_by: UserRef
    resolved_at: Timestamp


class GrievanceDetail(GrievanceSummary):
    description: str
    attachments: list[AttachmentOut]
    timeline: list[TimelineEventOut]
    info_request: InfoRequestOut | None
    escalation: EscalationOut | None
    resolution: ResolutionOut | None
    rejection_reason: str | None
    reopen_count: int
    reopen_until: Timestamp | None


class GrievancePage(Out):
    items: list[GrievanceSummary]
    total: int
    page: int
    page_size: int
    total_pages: int


class GrievanceListParams(In):
    search: Annotated[str, Field(max_length=200)] = ""
    status: Filter[Status | Literal["open", "awaiting_assignment", "completed"]] = None
    category_id: Filter[uuid.UUID] = None
    department_id: Filter[uuid.UUID] = None
    location_id: Filter[uuid.UUID] = None
    priority: Filter[Priority] = None
    handler_id: Filter[uuid.UUID | Literal["unassigned"]] = None
    overdue: bool = False
    sort: Literal["createdAt", "updatedAt", "dueAt", "priority", "status", "reference", "title"] = "createdAt"
    direction: Literal["asc", "desc"] = "desc"
    page: Annotated[int, Field(ge=1, le=1_000_000)] = 1
    page_size: Annotated[int, Field(ge=1, le=100)] = 10


class CreateGrievanceInput(In):
    title: cleaned(8, 100, "Write a title of at least 8 characters.", "Keep the title under 100 characters.")
    description: cleaned(30, 2000, "Describe what happened in at least 30 characters.", "Keep the description under 2,000 characters.")
    category_id: uuid.UUID
    department_id: uuid.UUID
    location_id: uuid.UUID
    priority: Priority
    is_confidential: bool = False


class PriorityInput(In):
    priority: Priority


class AssignInput(In):
    handler_id: uuid.UUID
    note: LongText | None = None


class RemarkInput(In):
    body: LongText
    visibility: Visibility


# ---- Actions: one shape per workflow step -----------------------------------


class StartReview(In):
    type: Literal["START_REVIEW"]


class StartWork(In):
    type: Literal["START_WORK"]


class Reject(In):
    type: Literal["REJECT"]
    reason: LongText


class RequestInfo(In):
    type: Literal["REQUEST_INFO"]
    question: LongText


class ProvideInfo(In):
    """Files are sent as `attachments` in a multipart request."""

    type: Literal["PROVIDE_INFO"]
    message: LongText


class ResumeWork(In):
    type: Literal["RESUME_WORK"]
    note: LongText


class Escalate(In):
    type: Literal["ESCALATE"]
    authority: LongText
    reason: LongText


class ReturnEscalation(In):
    type: Literal["RETURN_ESCALATION"]
    direction: LongText


class Resolve(In):
    type: Literal["RESOLVE"]
    summary: LongText
    action_taken: LongText


class Reopen(In):
    type: Literal["REOPEN"]
    reason: LongText


class Close(In):
    type: Literal["CLOSE"]
    comment: LongText | None = None


GrievanceAction = Annotated[
    StartReview | StartWork | Reject | RequestInfo | ProvideInfo | ResumeWork | Escalate | ReturnEscalation | Resolve | Reopen | Close,
    Field(discriminator="type"),
]


class HandlerWorkload(Out):
    handler: HandlerRef
    is_active: bool
    open: int
    newly_assigned: int
    in_progress: int
    pending_employee: int
    escalated: int
    overdue: int
    completed: int


class AttachmentUrl(Out):
    url: str
    expires_in: int
