"""Departments, locations and categories. Deactivating hides a record from new forms and keeps history intact."""

import uuid

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.exceptions import Conflict, NotFound
from app.db.models import Category, Department, Grievance, Location, User
from app.repositories.grievances import is_open
from app.schemas.setup import CategoryInput, CategoryOut, DepartmentInput, DepartmentOut, LocationInput, LocationOut
from app.services.users import assert_active_reference
from app.workflows.lifecycle import Role

NOUN = {Department: "department", Location: "location", Category: "category"}
type SetupInput = DepartmentInput | LocationInput | CategoryInput


def _tally(db: Session, model, column, *conditions) -> dict[uuid.UUID, int]:
    return dict(db.execute(select(column, func.count()).select_from(model).where(*conditions).group_by(column)).all())


def _present(db: Session, model, rows: list) -> list:
    column = {Department: Grievance.department_id, Location: Grievance.location_id, Category: Grievance.category_id}[model]
    open_work = _tally(db, Grievance, column, is_open())
    if model is Category:
        everything = _tally(db, Grievance, column)
        return [
            CategoryOut(**_base(c), responsible_department_id=c.responsible_department_id, grievance_count=everything.get(c.id, 0),
                        open_grievances=open_work.get(c.id, 0))
            for c in rows
        ]  # fmt: skip
    place = User.department_id if model is Department else User.location_id
    people = _tally(db, User, place, User.is_active)
    if model is Location:
        return [LocationOut(**_base(r), employee_count=people.get(r.id, 0), open_grievances=open_work.get(r.id, 0)) for r in rows]
    handlers = _tally(db, User, place, User.is_active, User.role == Role.HANDLER)
    return [
        DepartmentOut(**_base(d), code=d.code, employee_count=people.get(d.id, 0), handler_count=handlers.get(d.id, 0),
                      open_grievances=open_work.get(d.id, 0))
        for d in rows
    ]  # fmt: skip


def _base(r) -> dict:
    return {"id": r.id, "name": r.name, "description": r.description, "is_active": r.is_active, "created_at": r.created_at}


def list_all(db: Session, model) -> list:
    return _present(db, model, list(db.scalars(select(model).order_by(model.name))))


def save(db: Session, model, data: SetupInput, record_id: uuid.UUID | None = None):
    noun = NOUN[model]
    record = db.get(model, record_id, with_for_update=True) if record_id else model()
    if not record:
        raise NotFound(f"This {noun} no longer exists.")

    def taken(condition) -> bool:
        return (
            db.scalar(select(model.id).where(condition, model.id != record_id) if record_id else select(model.id).where(condition))
            is not None
        )

    with db.no_autoflush:
        if taken(func.lower(model.name) == data.name.lower()):
            raise Conflict(f"A {noun} with this name already exists.", "name")
        if model is Department and taken(Department.code == data.code):
            raise Conflict("This code is already used.", "code")
        if model is Category and data.responsible_department_id:
            message, field = "Choose a department from the list.", "responsibleDepartmentId"
            assert_active_reference(db, Department, data.responsible_department_id, message, field, record.responsible_department_id)
    for name, value in data.model_dump().items():
        setattr(record, name, value)
    db.add(record)
    db.commit()
    return _present(db, model, [record])[0]
