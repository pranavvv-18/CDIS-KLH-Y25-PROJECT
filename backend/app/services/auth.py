"""Registration, sign-in, sessions and passwords."""

import uuid
from dataclasses import dataclass
from datetime import datetime, timedelta

from sqlalchemy import delete, select, update
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.exceptions import Forbidden, Invalid, Unauthenticated
from app.core.permissions import Caller
from app.core.security import (
    create_access_token,
    digest,
    hash_password,
    needs_rehash,
    new_secret,
    verify_password,
)
from app.db.base import utcnow
from app.db.models import AuthSession, Department, Location, PasswordResetToken, RefreshToken, User
from app.schemas.common import NamedRef
from app.schemas.users import RegisterInput, RegistrationOptions, SessionOut, UserOut
from app.services.email import get_email
from app.services.users import assert_active_reference, assert_unique
from app.workflows.lifecycle import Role


@dataclass(frozen=True)
class IssuedSession:
    """`body` goes to the browser as JSON. `refresh_token` goes only into the HttpOnly cookie."""

    body: SessionOut
    refresh_token: str
    remember: bool
    expires_at: datetime


def _issue(db: Session, user: User, session: AuthSession) -> IssuedSession:
    secret = new_secret()
    db.add(RefreshToken(session_id=session.id, token_hash=digest(secret)))
    access, expires = create_access_token(user.id, session.id)
    body = SessionOut(user=UserOut.model_validate(user), access_token=access, expires_at=expires)
    return IssuedSession(body, secret, session.remember, session.expires_at)


def _start_session(db: Session, user: User, remember: bool) -> IssuedSession:
    s, now = get_settings(), utcnow()
    db.execute(delete(AuthSession).where(AuthSession.user_id == user.id, AuthSession.expires_at < now))
    lifetime = timedelta(days=s.remembered_session_days) if remember else timedelta(hours=s.session_hours)
    session = AuthSession(user_id=user.id, remember=remember, expires_at=now + lifetime)
    db.add(session)
    db.flush()
    return _issue(db, user, session)


def revoke_sessions(db: Session, user_id: uuid.UUID, keep: uuid.UUID | None = None) -> None:
    query = update(AuthSession).where(AuthSession.user_id == user_id, AuthSession.revoked_at.is_(None))
    if keep:
        query = query.where(AuthSession.id != keep)
    db.execute(query.values(revoked_at=utcnow()))


def login(db: Session, email: str, password: str, remember: bool) -> IssuedSession:
    user = db.scalar(select(User).where(User.email == email.strip().lower().replace("\x00", "")))
    if not verify_password(password, user.password_hash if user else None):
        raise Unauthenticated("The email or password is incorrect.")
    # Said only to someone who knows the password, so it does not reveal accounts.
    if not user.is_active:
        raise Forbidden("This account is deactivated. Contact an administrator.")
    if needs_rehash(user.password_hash):
        user.password_hash = hash_password(password)
    issued = _start_session(db, user, remember)
    db.commit()
    return issued


def register(db: Session, data: RegisterInput) -> IssuedSession:
    assert_unique(db, data.email, data.employee_code)
    assert_active_reference(db, Department, data.department_id, "Choose a department.", "departmentId")
    assert_active_reference(db, Location, data.location_id, "Choose a location.", "locationId")
    fields = data.model_dump(exclude={"password"})
    user = User(**fields, role=Role.EMPLOYEE, password_hash=hash_password(data.password))
    db.add(user)
    db.flush()
    issued = _start_session(db, user, remember=False)
    db.commit()
    return issued


def registration_options(db: Session) -> RegistrationOptions:
    def active(model):
        return [NamedRef(id=i, name=n) for i, n in db.execute(select(model.id, model.name).where(model.is_active).order_by(model.name))]

    return RegistrationOptions(departments=active(Department), locations=active(Location))


def refresh(db: Session, secret: str) -> IssuedSession:
    """Swap a refresh token for a new one. A token that comes back after it was replaced ends the session."""
    now = utcnow()
    token = db.scalar(select(RefreshToken).where(RefreshToken.token_hash == digest(secret)))
    if not token:
        raise Unauthenticated
    session = db.scalar(select(AuthSession).where(AuthSession.id == token.session_id).with_for_update())
    db.refresh(token)
    user = db.get(User, session.user_id)
    if session.revoked_at or session.expires_at <= now or not user.is_active:
        raise Unauthenticated
    # Two tabs can refresh at the same moment, so a just-replaced token works for a few seconds.
    if token.used_at and now - token.used_at > timedelta(seconds=get_settings().refresh_reuse_grace_seconds):
        session.revoked_at = now
        db.commit()
        raise Unauthenticated
    token.used_at = token.used_at or now
    issued = _issue(db, user, session)
    db.commit()
    return issued


def logout(db: Session, secret: str | None, session_id: uuid.UUID | None = None) -> None:
    """Ends the session named by the cookie or the access token. Safe to repeat."""
    ids = {session_id} if session_id else set()
    if secret:
        ids |= set(db.scalars(select(RefreshToken.session_id).where(RefreshToken.token_hash == digest(secret))))
    if ids:
        db.execute(update(AuthSession).where(AuthSession.id.in_(ids), AuthSession.revoked_at.is_(None)).values(revoked_at=utcnow()))
        db.commit()


# ---- Passwords ---------------------------------------------------------------


def change_password(db: Session, caller: Caller, current: str, new: str) -> None:
    if not verify_password(current, caller.user.password_hash):
        raise Invalid("Current password is incorrect.", "currentPassword")
    caller.user.password_hash = hash_password(new)
    revoke_sessions(db, caller.user.id, keep=caller.session_id)
    db.commit()


def send_password_link(db: Session, user: User, *, new_account: bool = False) -> None:
    """Create a one-time link and email it. Only a digest of the token is stored. The caller commits first."""
    s, now = get_settings(), utcnow()
    db.execute(
        update(PasswordResetToken).where(PasswordResetToken.user_id == user.id, PasswordResetToken.used_at.is_(None)).values(used_at=now)
    )
    secret = new_secret()
    lifetime = timedelta(hours=s.account_setup_hours) if new_account else timedelta(minutes=s.password_reset_minutes)
    db.add(PasswordResetToken(user_id=user.id, token_hash=digest(secret), expires_at=now + lifetime))
    db.commit()
    # After "#", so the token is not sent to web servers or written to their logs.
    link = f"{s.frontend_url}/reset-password#token={secret}"
    subject = "Choose a password for your new account" if new_account else "Reset your password"
    get_email().send(user.email, subject, f"Open this link to choose a password: {link}")


def request_password_reset(email: str) -> None:
    """Runs after the response is sent, so neither the answer nor its timing shows whether the account exists."""
    from app.db.session import SessionLocal

    with SessionLocal() as db:
        user = db.scalar(select(User).where(User.email == email.strip().lower().replace("\x00", ""), User.is_active))
        if user:
            send_password_link(db, user)


def confirm_password_reset(db: Session, secret: str, new_password: str) -> None:
    now = utcnow()
    token = db.scalar(select(PasswordResetToken).where(PasswordResetToken.token_hash == digest(secret)).with_for_update())
    user = db.get(User, token.user_id) if token else None
    if not token or token.used_at or token.expires_at <= now or not user.is_active:
        raise Invalid("This reset link is not valid or has expired. Request a new one.")
    token.used_at = now
    user.password_hash = hash_password(new_password)
    revoke_sessions(db, user.id)
    db.commit()
