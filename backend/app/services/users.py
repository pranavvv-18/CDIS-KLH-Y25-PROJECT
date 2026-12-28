"""Accounts, as managed by administrators and by their owners."""

import uuid

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.core.exceptions import Conflict, Invalid, NotFound, Unauthenticated
from app.core.security import unusable_password
from app.db.models import Department, Grievance, Location, User
from app.repositories.grievances import is_open, search_words
from app.schemas.users import ProfileInput, UserInput, UserListParams
from app.workflows.lifecycle import Role


def assert_unique(db: Session, email: str, employee_code: str, except_id: uuid.UUID | None = None) -> None:
    """Friendly messages for the usual case. Unique constraints still catch two requests at once."""
    others = select(User.email, User.employee_code).where(or_(User.email == email, User.employee_code == employee_code))
    if except_id:
        others = others.where(User.id != except_id)
    found = db.execute(others).all()
    if any(row.email == email for row in found):
        raise Conflict("An account with this email already exists.", "email")
    if found:
        raise Conflict("This employee ID is already registered.", "employeeCode")


def assert_active_reference(db: Session, model, ref_id: uuid.UUID, message: str, field: str, keep: uuid.UUID | None = None) -> None:
    """The record must exist and be active, unless it is the one already in use."""
    active = db.scalar(select(model.is_active).where(model.id == ref_id))
    if active is None or (not active and ref_id != keep):
        raise Invalid(message, field)


def _assert_no_open_work(db: Session, user_id: uuid.UUID) -> None:
    n = db.scalar(select(func.count(Grievance.id)).where(Grievance.handler_id == user_id, is_open()))
    if n:
        raise Conflict(f"This handler has {n} open grievance{'' if n == 1 else 's'}. Reassign the open work first.")


def list_users(db: Session, p: UserListParams) -> list[User]:
    query = select(User).order_by(User.full_name)
    if p.role:
        query = query.where(User.role == p.role)
    if p.department_id:
        query = query.where(User.department_id == p.department_id)
    if p.search.strip():
        query = query.where(search_words(p.search, User.full_name, User.email, User.employee_code, User.designation))
    return list(db.scalars(query))


def create_user(db: Session, data: UserInput) -> User:
    """The account has no usable password until its owner opens the link they are sent."""
    from app.services.auth import send_password_link

    assert_unique(db, data.email, data.employee_code)
    assert_active_reference(db, Department, data.department_id, "Choose a department.", "departmentId")
    assert_active_reference(db, Location, data.location_id, "Choose a location.", "locationId")
    user = User(**data.model_dump(), password_hash=unusable_password())
    db.add(user)
    db.commit()
    send_password_link(db, user, new_account=True)
    return user


def _lock_for_admin(db: Session, admin: User, user_id: uuid.UUID) -> User:
    """
    Locks both accounts, so two administrators cannot deactivate each other at
    once, and no work can be assigned to a handler while they are being removed.
    """
    locked = db.scalars(
        select(User)
        .where(User.id.in_({admin.id, user_id}))
        .order_by(User.id)
        .with_for_update(key_share=True)
        .execution_options(populate_existing=True)
    ).all()
    if not admin.is_active or admin.role != Role.ADMIN:
        raise Unauthenticated
    user = next((u for u in locked if u.id == user_id), None)
    if not user:
        raise NotFound("User not found.")
    return user


def update_user(db: Session, admin: User, user_id: uuid.UUID, data: UserInput) -> User:
    user = _lock_for_admin(db, admin, user_id)
    if user.role != data.role:
        if user.id == admin.id:
            raise Conflict("You cannot change your own role.", "role")
        if user.role == Role.HANDLER:
            _assert_no_open_work(db, user.id)
    assert_unique(db, data.email, data.employee_code, user.id)
    assert_active_reference(db, Department, data.department_id, "Choose a department.", "departmentId", user.department_id)
    assert_active_reference(db, Location, data.location_id, "Choose a location.", "locationId", user.location_id)
    for name, value in data.model_dump().items():
        setattr(user, name, value)
    db.commit()
    return user


def set_active(db: Session, admin: User, user_id: uuid.UUID, is_active: bool) -> User:
    from app.services.auth import revoke_sessions

    if user_id == admin.id:
        raise Conflict("You cannot deactivate your own account.")
    user = _lock_for_admin(db, admin, user_id)
    if not is_active:
        if user.role == Role.HANDLER:
            _assert_no_open_work(db, user.id)
        revoke_sessions(db, user.id)
    user.is_active = is_active
    db.commit()
    return user


def update_profile(db: Session, user: User, data: ProfileInput) -> User:
    assert_active_reference(db, Location, data.location_id, "Choose a location.", "locationId", user.location_id)
    for name, value in data.model_dump().items():
        setattr(user, name, value)
    db.commit()
    return user
