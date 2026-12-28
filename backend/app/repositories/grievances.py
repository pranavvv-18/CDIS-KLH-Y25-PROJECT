"""
Reads grievances for one viewer. Visibility and confidentiality are part of the
SQL: a withheld name never leaves the database.
"""

import math
import uuid
from datetime import datetime

from sqlalchemy import ColumnElement, Row, Select, and_, case, func, or_, select, type_coerce
from sqlalchemy.orm import Session, aliased

from app.core.exceptions import NotFound
from app.core.permissions import identity_withheld, visible_to
from app.db.base import EnumText, utcnow
from app.db.models import (
    Attachment,
    Category,
    Department,
    Escalation,
    Grievance,
    GrievanceEvent,
    InfoRequest,
    Location,
    Resolution,
    User,
)
from app.schemas.common import NamedRef, UserRef
from app.schemas.grievances import (
    AttachmentOut,
    EmployeeRef,
    EscalationOut,
    GrievanceDetail,
    GrievanceListParams,
    GrievancePage,
    GrievanceSummary,
    HandlerRef,
    InfoRequestOut,
    ResolutionOut,
    TimelineEventOut,
)
from app.workflows.lifecycle import OPEN_STATUSES, STATUS_GROUPS, Priority, Role, Status, Visibility, reopen_until

Handler = aliased(User, name="handler")
HandlerDepartment = aliased(Department, name="handler_department")
Employee = aliased(User, name="employee")

PRIORITY_RANK = case({p.value: i for i, p in enumerate(Priority)}, value=type_coerce(Grievance.priority, EnumText(Priority).impl))
STATUS_RANK = case({s.value: i for i, s in enumerate(Status)}, value=type_coerce(Grievance.status, EnumText(Status).impl))


def is_open() -> ColumnElement[bool]:
    return Grievance.status.in_(OPEN_STATUSES)


def is_overdue(now: datetime) -> ColumnElement[bool]:
    return and_(is_open(), Grievance.due_at < now)


def _unless(hidden: ColumnElement[bool], column) -> ColumnElement:
    return case((hidden, None), else_=column)


# ---- Lists ------------------------------------------------------------------


def _summary_query(viewer: User, now: datetime) -> Select:
    hidden = identity_withheld(viewer)
    attachments = select(func.count()).where(Attachment.grievance_id == Grievance.id).correlate(Grievance).scalar_subquery()
    # Columns are named one by one. `employee_id` is deliberately not among them.
    return (
        select(
            Grievance.id,
            Grievance.reference,
            Grievance.title,
            Grievance.status,
            Grievance.priority,
            Grievance.is_confidential,
            Grievance.created_at,
            Grievance.updated_at,
            Grievance.due_at,
            Grievance.resolved_at,
            is_overdue(now).label("is_overdue"),
            attachments.label("attachment_count"),
            Category.id.label("category_id"),
            Category.name.label("category_name"),
            Department.id.label("department_id"),
            Department.name.label("department_name"),
            Location.id.label("location_id"),
            Location.name.label("location_name"),
            hidden.label("withheld"),
            _unless(hidden, Employee.id).label("employee_ref"),
            _unless(hidden, Employee.full_name).label("employee_name"),
            _unless(hidden, Employee.employee_code).label("employee_code"),
            Handler.id.label("handler_ref"),
            Handler.full_name.label("handler_name"),
            Handler.role.label("handler_role"),
            Handler.designation.label("handler_designation"),
            HandlerDepartment.id.label("handler_department_id"),
            HandlerDepartment.name.label("handler_department_name"),
        )
        .select_from(Grievance)
        .join(Category, Category.id == Grievance.category_id)
        .join(Department, Department.id == Grievance.department_id)
        .join(Location, Location.id == Grievance.location_id)
        .join(Employee, Employee.id == Grievance.employee_id)
        .outerjoin(Handler, Handler.id == Grievance.handler_id)
        .outerjoin(HandlerDepartment, HandlerDepartment.id == Handler.department_id)
        .where(visible_to(viewer))
    )


def _summary_fields(row: Row) -> dict:
    handler = row.handler_ref and HandlerRef(
        id=row.handler_ref,
        full_name=row.handler_name,
        role=row.handler_role,
        designation=row.handler_designation,
        department=NamedRef(id=row.handler_department_id, name=row.handler_department_name),
    )
    return {
        "id": row.id,
        "reference": row.reference,
        "title": row.title,
        "status": row.status,
        "priority": row.priority,
        "category": NamedRef(id=row.category_id, name=row.category_name),
        "department": NamedRef(id=row.department_id, name=row.department_name),
        "location": NamedRef(id=row.location_id, name=row.location_name),
        "employee": EmployeeRef(
            id="withheld" if row.withheld else row.employee_ref,
            full_name="Name withheld" if row.withheld else row.employee_name,
            role=Role.EMPLOYEE,
            employee_code=row.employee_code,
            withheld=row.withheld,
        ),
        "handler": handler,
        "is_confidential": row.is_confidential,
        "attachment_count": row.attachment_count,
        "created_at": row.created_at,
        "updated_at": row.updated_at,
        "due_at": row.due_at,
        "is_overdue": row.is_overdue,
        "resolved_at": row.resolved_at,
    }


def _filters(p: GrievanceListParams, viewer: User, now: datetime) -> list[ColumnElement[bool]]:
    found: list[ColumnElement[bool]] = []
    if p.status in STATUS_GROUPS:
        found.append(Grievance.status.in_(STATUS_GROUPS[p.status]))
    elif p.status:
        found.append(Grievance.status == p.status)
    for column, value in (
        (Grievance.category_id, p.category_id),
        (Grievance.department_id, p.department_id),
        (Grievance.location_id, p.location_id),
        (Grievance.priority, p.priority),
    ):
        if value:
            found.append(column == value)
    if p.handler_id == "unassigned":
        found.append(Grievance.handler_id.is_(None))
    elif p.handler_id:
        found.append(Grievance.handler_id == p.handler_id)
    if p.overdue:
        found.append(is_overdue(now))
    hidden = identity_withheld(viewer)
    text = func.concat_ws(
        " ",
        Grievance.reference,
        Grievance.title,
        Grievance.description,
        Category.name,
        # Searching for a person must not confirm who raised a confidential grievance.
        _unless(hidden, Employee.full_name),
        _unless(hidden, Employee.employee_code),
        Handler.full_name,
    )
    found += [text.icontains(word, autoescape=True) for word in p.search.replace("\x00", "").split()]
    return found


def list_grievances(db: Session, viewer: User, p: GrievanceListParams) -> GrievancePage:
    now = utcnow()
    query = _summary_query(viewer, now).where(*_filters(p, viewer, now))
    total = db.scalar(select(func.count()).select_from(query.order_by(None).subquery())) or 0
    total_pages = max(1, math.ceil(total / p.page_size))
    page = min(p.page, total_pages)
    sort = {
        "createdAt": Grievance.created_at,
        "updatedAt": Grievance.updated_at,
        "dueAt": Grievance.due_at,
        "priority": PRIORITY_RANK,
        "status": STATUS_RANK,
        "reference": Grievance.reference,
        "title": func.lower(Grievance.title),
    }[p.sort]
    query = query.order_by(sort.asc() if p.direction == "asc" else sort.desc(), Grievance.created_at.desc(), Grievance.id)
    rows = db.execute(query.limit(p.page_size).offset((page - 1) * p.page_size))
    items = [GrievanceSummary(**_summary_fields(r)) for r in rows]
    return GrievancePage(items=items, total=total, page=page, page_size=p.page_size, total_pages=total_pages)


# ---- One grievance ------------------------------------------------------------


def person_columns(viewer: User) -> list[ColumnElement]:
    """Columns for whoever acted, hidden when that person is a withheld employee."""
    hidden = and_(identity_withheld(viewer), User.id == Grievance.employee_id)
    return [
        hidden.label("person_hidden"),
        _unless(hidden, User.id).label("person_id"),
        _unless(hidden, User.full_name).label("person_name"),
        User.role.label("person_role"),
    ]


def person_ref(row: Row) -> UserRef:
    if row.person_hidden:
        return UserRef(id="withheld", full_name="Name withheld", role=Role.EMPLOYEE)
    return UserRef(id=row.person_id, full_name=row.person_name, role=row.person_role)


def _related(db: Session, viewer: User, model, person_column, *conditions, order_by=None) -> list[Row]:
    """Rows belonging to one grievance, each with the person who made it."""
    query = (
        select(model, *person_columns(viewer))
        .join(Grievance, Grievance.id == model.grievance_id)
        .join(User, User.id == person_column)
        .where(*conditions)
    )
    return list(db.execute(query.order_by(order_by) if order_by is not None else query))


def readable_events(viewer: User) -> list[ColumnElement[bool]]:
    return [GrievanceEvent.visibility == Visibility.PUBLIC] if viewer.role == Role.EMPLOYEE else []


def get_detail(db: Session, viewer: User, grievance_id: uuid.UUID) -> GrievanceDetail:
    query = _summary_query(viewer, utcnow()).add_columns(Grievance.description, Grievance.rejection_reason, Grievance.reopen_count)
    row = db.execute(query.where(Grievance.id == grievance_id)).one_or_none()
    if not row:
        # The same answer for "missing" and "not yours", so nothing is revealed.
        raise NotFound("Grievance not found.")
    employee_view = viewer.role == Role.EMPLOYEE
    of = lambda model: model.grievance_id == grievance_id  # noqa: E731

    events = _related(
        db, viewer, GrievanceEvent, GrievanceEvent.actor_id, of(GrievanceEvent), *readable_events(viewer), order_by=GrievanceEvent.seq
    )
    files = _related(db, viewer, Attachment, Attachment.uploaded_by_id, of(Attachment), order_by=Attachment.uploaded_at)
    info = _related(db, viewer, InfoRequest, InfoRequest.requested_by_id, of(InfoRequest), InfoRequest.closed_at.is_(None))
    escalation = _related(db, viewer, Escalation, Escalation.raised_by_id, of(Escalation), Escalation.closed_at.is_(None))
    resolution = _related(db, viewer, Resolution, Resolution.resolved_by_id, of(Resolution), Resolution.superseded_at.is_(None))

    return GrievanceDetail(
        **_summary_fields(row),
        description=row.description,
        attachments=[
            AttachmentOut(
                id=a.id,
                file_name=a.file_name,
                mime_type=a.mime_type,
                size_bytes=a.size_bytes,
                uploaded_at=a.uploaded_at,
                uploaded_by=person_ref(r),
            )
            for r in files
            for a in (r[0],)
        ],
        timeline=[
            TimelineEventOut(
                id=e.id,
                type=e.type,
                from_status=e.from_status,
                to_status=e.to_status,
                body=e.body,
                internal_note=None if employee_view else e.internal_note,
                visibility=e.visibility,
                actor=person_ref(r),
                at=e.at,
            )
            for r in events
            for e in (r[0],)
        ],
        info_request=next(
            (InfoRequestOut(question=r[0].question, requested_at=r[0].requested_at, requested_by=person_ref(r)) for r in info), None
        ),
        escalation=next(
            (
                EscalationOut(
                    authority=r[0].authority,
                    reason=None if employee_view else r[0].reason,
                    raised_at=r[0].raised_at,
                    raised_by=person_ref(r),
                )
                for r in escalation
            ),
            None,
        ),
        resolution=next(
            (
                ResolutionOut(summary=r[0].summary, action_taken=r[0].action_taken, resolved_at=r[0].resolved_at, resolved_by=person_ref(r))
                for r in resolution
            ),
            None,
        ),
        rejection_reason=row.rejection_reason,
        reopen_count=row.reopen_count,
        reopen_until=reopen_until(row.status, row.resolved_at),
    )


def lock_grievance(db: Session, viewer: User, grievance_id: uuid.UUID) -> Grievance:
    """Load a grievance to change it. A second request for the same one waits here, then sees the new status."""
    query = select(Grievance).where(Grievance.id == grievance_id, visible_to(viewer))
    found = db.scalar(query.with_for_update().execution_options(populate_existing=True))
    if not found:
        raise NotFound("Grievance not found.")
    return found


def find_attachment(db: Session, viewer: User, attachment_id: uuid.UUID) -> Attachment:
    query = select(Attachment).join(Grievance, Grievance.id == Attachment.grievance_id)
    found = db.scalar(query.where(Attachment.id == attachment_id, visible_to(viewer)))
    if not found:
        raise NotFound("Attachment not found.")
    return found


def search_words(text: str, *columns) -> ColumnElement[bool]:
    return or_(*(c.icontains(text.strip().replace("\x00", ""), autoescape=True) for c in columns))
