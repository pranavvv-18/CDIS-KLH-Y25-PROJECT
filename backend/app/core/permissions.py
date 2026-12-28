"""Who is calling, and what they may see. Used by every protected endpoint and query."""

import uuid
from dataclasses import dataclass
from datetime import UTC, datetime
from typing import Annotated

from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import ColumnElement, and_, false, select, true
from sqlalchemy.orm import Session

from app.core.exceptions import Forbidden, Unauthenticated
from app.core.security import read_access_token
from app.db.models import AuthSession, Grievance, User
from app.db.session import get_db
from app.workflows.lifecycle import Role

DB = Annotated[Session, Depends(get_db)]
_bearer = HTTPBearer(auto_error=False, description="The accessToken returned by /auth/login")


@dataclass(frozen=True)
class Caller:
    user: User
    session_id: uuid.UUID


def load_caller(db: Session, user_id: uuid.UUID, session_id: uuid.UUID) -> Caller | None:
    """The account and session as they are now, so sign-out, deactivation and role changes apply at once."""
    user = db.scalar(
        select(User)
        .join(AuthSession, AuthSession.user_id == User.id)
        .where(
            User.id == user_id,
            User.is_active,
            AuthSession.id == session_id,
            AuthSession.revoked_at.is_(None),
            AuthSession.expires_at > datetime.now(UTC),
        )
    )
    return Caller(user, session_id) if user else None


def get_caller(db: DB, credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(_bearer)]) -> Caller:
    if not credentials:
        raise Unauthenticated
    caller = load_caller(db, *read_access_token(credentials.credentials))
    if not caller:
        raise Unauthenticated
    return caller


CurrentCaller = Annotated[Caller, Depends(get_caller)]


def get_user(caller: CurrentCaller) -> User:
    return caller.user


CurrentUser = Annotated[User, Depends(get_user)]


def require(role: Role):
    def check(user: CurrentUser) -> User:
        if user.role != role:
            raise Forbidden
        return user

    return check


AdminUser = Annotated[User, Depends(require(Role.ADMIN))]
EmployeeUser = Annotated[User, Depends(require(Role.EMPLOYEE))]


def visible_to(user: User) -> ColumnElement[bool]:
    """Employees see their own grievances, handlers their assignments, administrators everything."""
    match user.role:
        case Role.ADMIN:
            return true()
        case Role.EMPLOYEE:
            return Grievance.employee_id == user.id
        case Role.HANDLER:
            return Grievance.handler_id == user.id
    return false()


def identity_withheld(user: User) -> ColumnElement[bool]:
    """True, in SQL, for rows whose employee this viewer must not learn."""
    return and_(Grievance.is_confidential, user.role == Role.HANDLER)
