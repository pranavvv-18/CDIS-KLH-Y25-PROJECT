"""
The production demo seeder, against the throwaway test database.

File owners and modes need Linux, so on Windows run these in Docker:
    docker compose --profile test run --rm --build tests
"""

import logging
import os
import signal
import stat
import sys
from concurrent.futures import ThreadPoolExecutor

import pytest
from pydantic import TypeAdapter
from sqlalchemy import func, select, update
from sqlalchemy.exc import OperationalError
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.security import verify_password
from app.db.base import Base, utcnow
from app.db.models import Attachment, Category, Department, Grievance, GrievanceEvent, Location, User
from app.db.session import SessionLocal
from app.schemas.common import NewPassword
from app.storage.base import get_storage
from app.workflows.lifecycle import Status
from scripts import seed
from scripts import seed_production_demo as production
from tests.helpers import API

pytestmark = pytest.mark.skipif(os.name != "posix", reason="needs Linux file ownership")


@pytest.fixture
def file(tmp_path, monkeypatch):
    path = tmp_path / "demo-credentials.txt"
    monkeypatch.setattr(production, "CREDENTIALS_FILE", path)
    monkeypatch.setattr(get_settings(), "app_env", "production")
    monkeypatch.setattr(sys, "argv", ["seed_production_demo"])
    # main() replaces these handlers for its own process. Put pytest's back.
    before = {s: signal.getsignal(s) for s in (signal.SIGTERM, signal.SIGHUP)}
    yield path
    for s, handler in before.items():
        signal.signal(s, handler)


def stored_files() -> set:
    return {p for p in get_storage().root.rglob("*") if p.is_file()}


def row_count(db) -> int:
    return sum(db.scalar(select(func.count()).select_from(t)) for t in Base.metadata.sorted_tables)


def credentials(path) -> dict[str, str]:
    rows = [line.split() for line in path.read_text().splitlines() if "@" in line]
    return {row[1]: row[2] for row in rows}


# ---- A successful run


def test_everything_about_a_successful_run(file, db, client, capfd, caplog):
    caplog.set_level(logging.DEBUG)
    old = os.umask(0)  # The mode must not depend on the umask.
    try:
        assert production.main() == 0
    finally:
        os.umask(old)

    # The file: private, complete and labelled.
    info = file.stat()
    assert stat.S_IMODE(info.st_mode) == 0o600 and info.st_uid == os.getuid()
    assert file.read_text().startswith("FICTIONAL ACADEMIC DEMONSTRATION DATA")

    # The passwords: one each, all different, strong, and the ones that are in the database.
    passwords = credentials(file)
    users = list(db.scalars(select(User)))
    assert set(passwords) == {u.email for u in users} and len(users) == 33
    assert len(set(passwords.values())) == 33
    for u in users:
        password = TypeAdapter(NewPassword).validate_python(passwords[u.email])
        assert len(password) == production.PASSWORD_LENGTH and set(password) <= set(production.ALPHABET)
        assert verify_password(password, u.password_hash) and not verify_password(seed.DEMO_PASSWORD, u.password_hash)

    # Neither the terminal nor any log has one.
    out = capfd.readouterr()
    shown = out.out + out.err + caplog.text
    assert "33 fictional users and 90 fictional grievances" in shown
    assert not [p for p in [*passwords.values(), seed.DEMO_PASSWORD] if p in shown]

    # The histories come from the workflow engine, and nothing is in the future.
    counts = dict(db.execute(select(Grievance.status, func.count()).group_by(Grievance.status)).all())
    assert set(counts) == set(Status) and sum(counts.values()) == 90
    assert db.scalar(select(func.max(GrievanceEvent.at))) < utcnow()
    for g in db.scalars(select(Grievance)):
        last = select(GrievanceEvent.to_status).where(GrievanceEvent.grievance_id == g.id, GrievanceEvent.to_status.is_not(None))
        assert db.scalar(last.order_by(GrievanceEvent.seq.desc()).limit(1)) == g.status
        assert g.updated_at == db.scalar(select(func.max(GrievanceEvent.at)).where(GrievanceEvent.grievance_id == g.id))
    for a in db.scalars(select(Attachment)):
        assert len(get_storage().read(a.storage_key)) == a.size_bytes

    # Every record is labelled, and still fits the limits of the admin forms.
    for model in (Department, Location, Category, Grievance):
        texts = list(db.scalars(select(model.description)))
        assert texts and all(t.endswith(production.LABEL) for t in texts)
        assert model is Grievance or max(map(len, texts)) <= 200

    # People can sign in, except the deactivated account.
    def sign_in(email, password):
        return client.post(f"{API}/auth/login", json={"email": email, "password": password}).status_code

    for u in users:
        assert sign_in(u.email, passwords[u.email]) == (200 if u.is_active else 403)
    assert sign_in(users[0].email, seed.DEMO_PASSWORD) == 401


# ---- Refusals. None of them may change anything.


@pytest.mark.parametrize("env", ["development", "test"])
def test_only_runs_in_production(file, db, monkeypatch, capsys, env):
    monkeypatch.setattr(get_settings(), "app_env", env)
    assert production.main() == 1 and "Refused" in capsys.readouterr().out
    assert row_count(db) == 0 and not file.exists()


def test_the_development_seeder_still_refuses_production(file, db, monkeypatch, capsys):
    for argv in (["seed"], ["seed", "--reset"]):
        monkeypatch.setattr(sys, "argv", argv)
        assert seed.main() == 1 and "Refused" in capsys.readouterr().out
    assert row_count(db) == 0


def test_a_second_run_is_refused(file, db, capsys):
    assert production.main() == 0
    text, rows, files = file.read_text(), row_count(db), stored_files()
    db.rollback()
    assert production.main() == 1 and "already there" in capsys.readouterr().out
    file.rename(file.with_suffix(".moved"))  # Also when the credentials were moved away, as advised.
    assert production.main() == 1 and not file.exists()
    assert file.with_suffix(".moved").read_text() == text
    assert row_count(db) == rows and stored_files() == files


def test_a_database_with_other_data_is_refused(file, db, capsys):
    db.add(Department(code="REAL", name="A real department"))
    db.commit()
    assert production.main() == 1 and "not empty" in capsys.readouterr().out
    assert row_count(db) == 1 and not file.exists()


def test_an_existing_credentials_file_is_kept(file, db, capsys):
    file.write_text("keep me")
    assert production.main() == 1 and "already exists" in capsys.readouterr().out
    assert file.read_text() == "keep me" and row_count(db) == 0


def test_a_link_is_not_followed(file, db):
    target = file.with_name("elsewhere")
    file.symlink_to(target)
    assert production.main() == 1
    assert not target.exists() and row_count(db) == 0


def test_a_missing_folder_is_refused(file, db, monkeypatch, capsys):
    monkeypatch.setattr(production, "CREDENTIALS_FILE", file.parent / "missing" / "file.txt")
    assert production.main() == 1 and "Cannot create" in capsys.readouterr().out
    assert row_count(db) == 0


def test_a_real_email_domain_is_refused(file, db, monkeypatch, capsys):
    monkeypatch.setattr(get_settings(), "employee_email_domain", "company.com")
    assert production.main() == 1 and "EMPLOYEE_EMAIL_DOMAIN" in capsys.readouterr().out
    assert row_count(db) == 0


@pytest.mark.parametrize("owner", ["0:0", "ubuntu", "1000", "-1:5", "999999:999999"])
def test_owner_must_be_a_possible_deployment_user(file, db, monkeypatch, owner):
    monkeypatch.setattr(sys, "argv", ["seed_production_demo", f"--owner={owner}"])
    assert production.main() == 1
    assert row_count(db) == 0 and not file.exists()


# ---- Failures


def fail_after_40_grievances(monkeypatch, error):
    original, calls = seed.add_grievance, []

    def add(*args):
        calls.append(1)
        if len(calls) > 40:
            raise error
        original(*args)

    monkeypatch.setattr(seed, "add_grievance", add)


@pytest.mark.parametrize("error", [RuntimeError("stop"), KeyboardInterrupt(), SystemExit(1)])
def test_a_failure_halfway_undoes_everything(file, db, monkeypatch, error):
    files = stored_files()
    fail_after_40_grievances(monkeypatch, error)
    with pytest.raises(type(error)):
        production.main()
    assert row_count(db) == 0 and stored_files() == files and not file.exists()


def test_it_works_after_a_failed_run(file, db, monkeypatch):
    with monkeypatch.context() as m:
        fail_after_40_grievances(m, RuntimeError("stop"))
        with pytest.raises(RuntimeError):
            production.main()
    assert production.main() == 0
    assert row_count(db) > 0 and file.exists()


def test_a_full_disk_undoes_everything(file, db, monkeypatch, capsys):
    files = stored_files()

    def full(*_):
        raise OSError(28, "No space left on device")

    monkeypatch.setattr(production, "write_credentials", full)
    assert production.main() == 1 and "everything was undone: No space left" in capsys.readouterr().out
    assert row_count(db) == 0 and stored_files() == files and not file.exists()


def test_database_errors_show_no_row_values(file, db, monkeypatch, capsys):
    def clash(session, *_):
        session.execute(update(User).values(email="same@ael-demo.example"))

    monkeypatch.setattr(production, "add_labels", clash)
    assert production.main() == 1
    out = capsys.readouterr().out
    assert "everything was undone" in out and "argon2" not in out and "same@" not in out
    assert row_count(db) == 0 and not file.exists()


@pytest.mark.parametrize(("saved_first", "checkable", "code"), [(False, True, 1), (True, True, 0), (True, False, 2)])
def test_a_connection_lost_during_the_commit(file, db, monkeypatch, capsys, saved_first, checkable, code):
    """The credentials survive whenever the accounts might exist."""
    files, real_commit = stored_files(), Session.commit

    def lost(self):
        if saved_first:
            real_commit(self)
        raise OperationalError("COMMIT", {}, Exception("connection lost"))

    monkeypatch.setattr(Session, "commit", lost)
    if not checkable:
        monkeypatch.setattr(production, "was_committed", lambda: None)
    assert production.main() == code
    assert (row_count(db) > 0) is saved_first
    assert file.exists() is saved_first and (stored_files() > files) is saved_first
    if saved_first:
        assert len(credentials(file)) == 33


def test_two_runs_at_once_seed_once(file, db, tmp_path):
    """Past the file check, the database lock and the check under it still allow only one."""

    def attempt(i):
        fd = os.open(tmp_path / f"{i}.txt", os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600)
        try:
            with SessionLocal() as session:
                production.seed_production(session, fd)
            return True
        except production.Refused:
            return False
        finally:
            os.close(fd)

    with ThreadPoolExecutor(2) as pool:
        assert sorted(pool.map(attempt, range(2))) == [False, True]
    assert db.scalar(select(func.count(User.id))) == 33
