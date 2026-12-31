"""
Fills an EMPTY production database with FICTIONAL ACADEMIC DEMONSTRATION DATA.

    python -m scripts.seed_production_demo [--owner UID:GID]

- Runs only when APP_ENV=production.
- Refuses when the database holds any data, demo or real. It has no reset and
  never deletes or changes existing rows.
- Gives every account its own random password. They are written only to
  CREDENTIALS_FILE (mode 600), never to the terminal or a log.
- Is one transaction. On failure, the rows, files and credentials are removed.

The dataset and the workflow replay come from scripts/seed.py. README.md has the
steps to run and check it.

Started as root (needed in Docker, to give the credentials file to the
deployment user), it does everything else as the image's `appuser`, so the API
can use the attachment folders.
"""

import argparse
import contextlib
import logging
import os
import secrets
import signal
import string
import sys
from collections.abc import Iterator
from pathlib import Path

from sqlalchemy import func, select, update
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.db.base import utcnow
from app.db.models import Category, Department, Grievance, Location, User
from app.db.session import SessionLocal
from app.storage.base import get_storage
from scripts import seed

CREDENTIALS_FILE = Path("/opt/aparna/demo-credentials.txt")
APP_USER = "appuser"  # From the Dockerfile.
LABEL = "[Fictional academic demonstration data]"
PASSWORD_LENGTH = 20
# Without characters that are easily confused, such as l, 1, O and 0.
ALPHABET = "".join(c for c in string.ascii_letters + string.digits if c not in "Il1O0o")
LOCK = 7_202_612_310  # Any fixed number. Only one run can hold it.


class Refused(Exception):
    """Nothing was changed."""


class CommitUnknown(Exception):
    """The connection was lost while committing, so the data may or may not be there."""


# ---- Passwords and the credentials file


def new_password() -> str:
    while True:
        password = "".join(secrets.choice(ALPHABET) for _ in range(PASSWORD_LENGTH))
        if any(c.isalpha() for c in password) and any(c.isdigit() for c in password):
            return password


@contextlib.contextmanager
def file_owner_rights() -> Iterator[None]:
    """Root again for a moment, when the script was started as root."""
    uid, gid = os.geteuid(), os.getegid()
    if os.getuid() != 0:
        yield
        return
    os.seteuid(0)
    os.setegid(0)
    try:
        yield
    finally:
        os.setegid(gid)
        os.seteuid(uid)


def drop_to_app_user() -> None:
    import pwd

    try:
        account = pwd.getpwnam(APP_USER)
    except KeyError:
        raise Refused(f"There is no '{APP_USER}' account here. Outside Docker, run this as the user that runs the API.") from None
    os.setgroups([])
    os.setegid(account.pw_gid)
    os.seteuid(account.pw_uid)


def parse_owner(value: str | None) -> tuple[int, int] | None:
    """The deployment user. Root must be told who that is."""
    if value is None:
        if os.getuid() == 0:
            raise Refused('Say who owns the credentials file: --owner "$(id -u):$(id -g)"')
        return None
    uid, _, gid = value.partition(":")
    if not (uid.isdecimal() and gid.isdecimal()) or int(uid) == 0:
        raise Refused("--owner must be the deployment user's UID:GID in numbers, and not root.")
    if os.getuid() not in (0, int(uid)):
        raise Refused("Only root can give the credentials file to another user.")
    return int(uid), int(gid)


def reserve_file(owner: tuple[int, int] | None) -> int:
    """Creates the empty file with its final owner and mode, before any password exists."""
    try:
        # O_EXCL never overwrites a file and never follows a link.
        fd = os.open(CREDENTIALS_FILE, os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, 0o600)
    except FileExistsError:
        raise Refused(f"{CREDENTIALS_FILE} already exists. It may hold the only copy of the passwords, so it was not touched.") from None
    except OSError as err:
        raise Refused(f"Cannot create {CREDENTIALS_FILE}: {err.strerror}.") from None
    try:
        os.fchmod(fd, 0o600)
        if owner:
            os.fchown(fd, *owner)
    except BaseException:
        os.close(fd)
        CREDENTIALS_FILE.unlink()
        raise
    return fd


def write_credentials(fd: int, users: list[User], passwords: dict[str, str]) -> None:
    lines = [
        "FICTIONAL ACADEMIC DEMONSTRATION DATA",
        "Aparna Grievance Management System, a student project. Not an official Aparna Enterprises product.",
        "These people do not exist. Every password is different and random.",
        f"Created {utcnow():%Y-%m-%d %H:%M} UTC. Keep this file private. The passwords are not stored anywhere else.",
        "",
        f"{'ROLE':<10}{'EMAIL':<46}{'PASSWORD':<24}STATUS",
        *(f"{u.role.value:<10}{u.email:<46}{passwords[u.email]:<24}{'active' if u.is_active else 'deactivated'}" for u in users),
        "",
    ]
    with os.fdopen(os.dup(fd), "w", encoding="utf-8") as f:
        f.write("\n".join(lines))
        f.flush()
        os.fsync(f.fileno())


# ---- The database


def refuse_unless_empty(db: Session) -> None:
    demo_ids = [seed.key(p["id"]) for group in ("admins", "handlers", "employees") for p in seed.DATA[group]]
    if db.scalar(select(User.id).where(User.id.in_(demo_ids)).limit(1)):
        raise Refused("The demo data is already there.")
    for model in (User, Department, Location, Category, Grievance):
        if db.scalar(select(model.id).limit(1)):
            raise Refused(f"The database is not empty: '{model.__tablename__}' has rows. Demo data is never mixed with other data.")


def add_labels(db: Session) -> None:
    """Every record that people read says what it is. The database was empty, so every row is ours."""
    for model, gap in ((Department, " "), (Location, " "), (Category, " "), (Grievance, "\n\n")):
        labelled = func.concat(model.description, gap, LABEL)
        # updated_at is named so that labelling does not count as a change to the record.
        db.execute(
            update(model).values(description=labelled, updated_at=model.updated_at), execution_options={"synchronize_session": False}
        )


def was_committed() -> bool | None:
    """Asks a new connection. None means it could not find out."""
    try:
        with SessionLocal() as db:
            db.execute(select(func.pg_advisory_xact_lock(LOCK)))  # Waits for the first transaction to end.
            return db.scalar(select(User.id).where(User.id == seed.key("u-adm-1"))) is not None
    except SQLAlchemyError:
        return None


def seed_production(db: Session, fd: int) -> tuple[int, int]:
    """Adds everything in one transaction. Returns the number of users and grievances."""
    passwords: dict[str, str] = {}
    saved: list[str] = []
    committing = False

    def password_for(email: str) -> str:
        password = new_password()
        while password in passwords.values():
            password = new_password()
        passwords[email] = password
        return password

    try:
        if not db.scalar(select(func.pg_try_advisory_xact_lock(LOCK))):
            raise Refused("Another run is in progress.")
        refuse_unless_empty(db)
        users = list(seed.populate(db, utcnow(), saved, password_for).values())
        add_labels(db)
        grievances = db.scalar(select(func.count(Grievance.id)))
        # On disk before the commit. The other way round, a full disk could leave accounts nobody can use.
        write_credentials(fd, users, passwords)
        committing = True
        db.commit()
    except BaseException as err:
        with contextlib.suppress(SQLAlchemyError):
            db.rollback()
        outcome = was_committed() if committing else False
        if outcome is None:
            raise CommitUnknown from err
        if outcome is False:
            for storage_key in saved:
                get_storage().delete(storage_key)
            raise
    return len(users), grievances


# ---- Command


def check_environment() -> None:
    settings = get_settings()
    if settings.app_env != "production":
        raise Refused("This is only for APP_ENV=production. For development, use scripts.seed.")
    if os.name != "posix":
        raise Refused("File ownership and mode 600 need Linux.")
    if not settings.employee_email_domain.endswith(".example"):
        raise Refused("EMPLOYEE_EMAIL_DOMAIN must end in .example, so that no demo address can belong to a real person.")


def run(owner_option: str | None) -> None:
    check_environment()
    owner = parse_owner(owner_option)
    if os.getuid() == 0:
        drop_to_app_user()
    with SessionLocal() as db:
        refuse_unless_empty(db)  # Checked again under the lock.
        db.rollback()
        with file_owner_rights():
            fd = reserve_file(owner)
        try:
            users, grievances = seed_production(db, fd)
        except CommitUnknown:
            raise
        except BaseException:
            with file_owner_rights():
                CREDENTIALS_FILE.unlink(missing_ok=True)
            raise
        finally:
            os.close(fd)
    print(f"Added {users} fictional users and {grievances} fictional grievances.")
    print(f"The passwords are in {CREDENTIALS_FILE}")


def main() -> int:
    parser = argparse.ArgumentParser(description="Add fictional academic demonstration data to an empty production database.")
    parser.add_argument("--owner", metavar="UID:GID", help="the deployment user, who will own the credentials file")
    args = parser.parse_args()
    logging.getLogger("sqlalchemy").setLevel(logging.WARNING)
    # `docker stop` and a closed SSH session then undo the work, as Ctrl+C does.
    for name in ("SIGTERM", "SIGHUP"):
        if hasattr(signal, name):
            signal.signal(getattr(signal, name), lambda *_: sys.exit(1))
    try:
        run(args.owner)
    except Refused as err:
        print(f"Refused: {err} Nothing was changed.")
        return 1
    except CommitUnknown:
        print("The connection was lost while saving, and the result could not be checked. Nothing was removed.")
        print(f"If the demo accounts exist, {CREDENTIALS_FILE} is correct. If not, delete that file and run this again.")
        return 2
    except SQLAlchemyError as err:
        # Only the first line: the full text would include row values such as password hashes.
        reason = str(getattr(err, "orig", None) or type(err).__name__).splitlines()[0]
        print(f"Failed, and everything was undone: {reason}")
        return 1
    except OSError as err:
        print(f"Failed, and everything was undone: {err.strerror}{f' ({err.filename})' if err.filename else ''}")
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
