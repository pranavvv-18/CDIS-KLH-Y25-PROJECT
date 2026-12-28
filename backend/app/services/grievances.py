"""Submitting grievances and running workflow steps, each in one transaction."""

import uuid
from collections.abc import Callable, Iterator
from contextlib import contextmanager

from sqlalchemy import func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.exceptions import Invalid
from app.db.base import utcnow
from app.db.models import Attachment, Category, Department, Grievance, Location, ReferenceCounter, User
from app.repositories.grievances import get_detail, lock_grievance
from app.schemas.grievances import (
    AssignInput,
    Close,
    CreateGrievanceInput,
    Escalate,
    GrievanceAction,
    GrievanceDetail,
    ProvideInfo,
    Reject,
    RemarkInput,
    Reopen,
    RequestInfo,
    Resolve,
    ResumeWork,
    ReturnEscalation,
    StartReview,
    StartWork,
)
from app.services.users import assert_active_reference
from app.storage.base import get_storage
from app.storage.validation import MAX_FILES, CheckedFile
from app.workflows.engine import Workflow
from app.workflows.lifecycle import Priority, Status, due_date


def next_reference(db: Session, year: int) -> str:
    """
    One row per year holds the last number. The upsert locks it until commit,
    so simultaneous submissions queue and every number is used once.
    """
    query = insert(ReferenceCounter).values(year=year, last_value=1)
    query = query.on_conflict_do_update(index_elements=["year"], set_={"last_value": ReferenceCounter.last_value + 1})
    return f"AGR-{year}-{db.scalar(query.returning(ReferenceCounter.last_value)):04d}"


@contextmanager
def _stored(db: Session, files: list[CheckedFile]) -> Iterator[None]:
    """Files are written first. If the transaction then fails, they are removed again."""
    storage, saved = get_storage(), []
    try:
        for f in files:
            storage.save(f.storage_key, f.data)
            saved.append(f.storage_key)
        yield
        db.commit()
    except BaseException:
        db.rollback()
        for key in saved:
            storage.delete(key)
        raise


def _attach(db: Session, grievance_id: uuid.UUID, user_id: uuid.UUID, files: list[CheckedFile], at) -> None:
    db.add_all(
        Attachment(
            grievance_id=grievance_id,
            uploaded_by_id=user_id,
            file_name=f.file_name,
            mime_type=f.mime_type,
            size_bytes=len(f.data),
            sha256=f.sha256,
            storage_key=f.storage_key,
            uploaded_at=at,
        )
        for f in files
    )


def submit(db: Session, employee: User, data: CreateGrievanceInput, files: list[CheckedFile]) -> GrievanceDetail:
    assert_active_reference(db, Category, data.category_id, "Choose a category from the list.", "categoryId")
    assert_active_reference(db, Department, data.department_id, "Choose a department from the list.", "departmentId")
    assert_active_reference(db, Location, data.location_id, "Choose a location from the list.", "locationId")
    with _stored(db, files):
        now = utcnow()
        grievance = Grievance(
            **data.model_dump(),
            reference=next_reference(db, now.astimezone(get_settings().tz).year),
            employee_id=employee.id,
            status=Status.SUBMITTED,
            target_from=now,
            due_at=due_date(now, data.priority),
            created_at=now,
            updated_at=now,
        )
        db.add(grievance)
        db.flush()
        _attach(db, grievance.id, employee.id, files, now)
        Workflow(db, grievance, employee, now).submit()
    return get_detail(db, employee, grievance.id)


def _run(
    db: Session, actor: User, grievance_id: uuid.UUID, step: Callable[[Workflow], None], files: list[CheckedFile] = ()
) -> GrievanceDetail:
    with _stored(db, files):
        grievance = lock_grievance(db, actor, grievance_id)
        at = utcnow()
        step(Workflow(db, grievance, actor, at))
        if files:
            existing = db.scalar(select(func.count(Attachment.id)).where(Attachment.grievance_id == grievance.id))
            if existing + len(files) > MAX_FILES:
                raise Invalid(f"A grievance can have at most {MAX_FILES} files.", "attachments")
            _attach(db, grievance.id, actor.id, files, at)
    return get_detail(db, actor, grievance_id)


def act(db: Session, actor: User, grievance_id: uuid.UUID, action: GrievanceAction, files: list[CheckedFile]) -> GrievanceDetail:
    if files and not isinstance(action, ProvideInfo):
        raise Invalid("Files can only be added to a response.", "attachments")

    def step(w: Workflow) -> None:
        match action:
            case StartReview():
                w.start_review()
            case StartWork():
                w.start_work()
            case Reject(reason=reason):
                w.reject(reason)
            case RequestInfo(question=question):
                w.request_info(question)
            case ProvideInfo(message=message):
                w.provide_info(message)
            case ResumeWork(note=note):
                w.resume_work(note)
            case Escalate(authority=authority, reason=reason):
                w.escalate(authority, reason)
            case ReturnEscalation(direction=direction):
                w.return_escalation(direction)
            case Resolve(summary=summary, action_taken=action_taken):
                w.resolve(summary, action_taken)
            case Reopen(reason=reason):
                w.reopen(reason)
            case Close(comment=comment):
                w.close(comment)

    return _run(db, actor, grievance_id, step, files)


def assign(db: Session, admin: User, grievance_id: uuid.UUID, data: AssignInput) -> GrievanceDetail:
    return _run(db, admin, grievance_id, lambda w: w.assign(data.handler_id, data.note))


def add_remark(db: Session, actor: User, grievance_id: uuid.UUID, data: RemarkInput) -> GrievanceDetail:
    return _run(db, actor, grievance_id, lambda w: w.remark(data.body, data.visibility))


def set_priority(db: Session, admin: User, grievance_id: uuid.UUID, priority: Priority) -> GrievanceDetail:
    return _run(db, admin, grievance_id, lambda w: w.set_priority(priority))
