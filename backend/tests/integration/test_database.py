"""Guarantees that rest on PostgreSQL: constraints, locking and rollback."""

import re
import uuid
from concurrent.futures import ThreadPoolExecutor
from itertools import pairwise

import pytest
from alembic.autogenerate import compare_metadata
from alembic.migration import MigrationContext
from sqlalchemy import delete, func, select, text, update
from sqlalchemy.exc import IntegrityError

from app.core.exceptions import AppError, Conflict
from app.db.base import Base, utcnow
from app.db.models import Department, Grievance, GrievanceEvent, InfoRequest, Notification, ReferenceCounter, User
from app.db.session import SessionLocal, engine
from app.repositories.grievances import lock_grievance
from app.schemas.grievances import CreateGrievanceInput
from app.services import grievances as service
from app.services.users import set_active
from app.workflows.engine import Workflow
from app.workflows.lifecycle import Status


def in_parallel(count, work):
    with ThreadPoolExecutor(count) as pool:
        return [f.result() for f in [pool.submit(work, i) for i in range(count)]]


def user(db, person) -> User:
    return db.get(User, uuid.UUID(person.id))


def data(world) -> CreateGrievanceInput:
    return CreateGrievanceInput.model_validate(world.form())


def test_migrations_match_the_models():
    with engine.connect() as connection:
        assert compare_metadata(MigrationContext.configure(connection), Base.metadata) == []


def test_server_is_postgresql_17(db):
    assert db.scalar(text("SHOW server_version")).startswith("17")


def test_foreign_keys_protect_history(world, db):
    world.at("SUBMITTED")
    for row in (delete(Department).where(Department.id == world.dept.id), delete(User).where(User.id == uuid.UUID(world.employee.id))):
        with pytest.raises(IntegrityError):
            db.execute(row)
        db.rollback()


def test_unique_email_and_name(world, db):
    db.add(Department(code="ZZ", name="PRODUCTION"))
    with pytest.raises(IntegrityError, match="uq_departments_name_lower"):
        db.flush()
    db.rollback()
    with pytest.raises(IntegrityError, match="uq_users_email"):
        db.execute(update(User).where(User.id == uuid.UUID(world.other.id)).values(email=world.employee.email))


@pytest.mark.parametrize(
    "values",
    [
        {"status": Status.RESOLVED},
        {"status": Status.REJECTED},
        {"status": Status.ASSIGNED},
        {"rejection_reason": "Why not"},
    ],
)
def test_database_refuses_records_that_disagree_with_their_status(world, db, values):
    gid = world.at("SUBMITTED")
    with pytest.raises(IntegrityError):
        db.execute(update(Grievance).where(Grievance.id == uuid.UUID(gid)).values(**values))


def test_timeline_cannot_be_rewritten(world, db):
    world.at("SUBMITTED")
    for change in (update(GrievanceEvent).values(body="Changed"), delete(GrievanceEvent).where(GrievanceEvent.at < utcnow())):
        with pytest.raises(IntegrityError, match="append-only"):
            db.execute(change)
        db.rollback()


def test_one_open_question_at_a_time(world, db):
    gid = uuid.UUID(world.at("PENDING_EMPLOYEE"))
    db.add(InfoRequest(grievance_id=gid, question="Another?", requested_by_id=uuid.UUID(world.handler.id), requested_at=utcnow()))
    with pytest.raises(IntegrityError, match="uq_info_requests_open"):
        db.flush()


def test_simultaneous_submissions_get_different_references(world):
    def submit(_):
        with SessionLocal() as db:
            return service.submit(db, user(db, world.employee), data(world), []).reference

    references = sorted(in_parallel(10, submit))
    assert [int(re.search(r"\d+$", r).group()) for r in references] == list(range(1, 11))


def test_failed_submission_leaves_nothing_behind(world, db, monkeypatch):
    def broken(self):
        raise RuntimeError("stop here")

    monkeypatch.setattr(Workflow, "submit", broken)
    with pytest.raises(RuntimeError):
        service.submit(db, user(db, world.employee), data(world), [])
    for model in (Grievance, GrievanceEvent, Notification, ReferenceCounter):
        assert db.scalar(select(func.count()).select_from(model)) == 0


def test_failed_step_is_undone_as_a_whole(world, db, monkeypatch):
    gid = world.at("SUBMITTED")
    before = world.admin.get(f"/grievances/{gid}")
    original, calls = Workflow._record, []

    def fail_on_second(self, *a, **kw):
        calls.append(a)
        if len(calls) == 2:
            raise RuntimeError("stop here")
        original(self, *a, **kw)

    # Direct assignment writes two events. The first must not survive the second failing.
    monkeypatch.setattr(Workflow, "_record", fail_on_second)
    with pytest.raises(RuntimeError):
        service._run(db, user(db, world.admin), uuid.UUID(gid), lambda w: w.assign(uuid.UUID(world.handler.id), None))
    monkeypatch.undo()
    assert len(calls) == 2 and world.admin.get(f"/grievances/{gid}") == before


def test_simultaneous_actions_apply_once(world):
    gid = uuid.UUID(world.at("RESOLVED"))

    def close(i):
        with SessionLocal() as db:
            try:
                service._run(db, user(db, world.employee if i % 2 else world.admin), gid, lambda w: w.close(None))
                return "closed"
            except Conflict:
                return "refused"

    results = in_parallel(6, close)
    assert results.count("closed") == 1 and results.count("refused") == 5
    timeline = world.admin.get(f"/grievances/{gid}")["timeline"]
    assert [e["type"] for e in timeline].count("CLOSED") == 1


def test_close_and_reopen_cannot_both_win(world):
    gid = uuid.UUID(world.at("RESOLVED"))
    steps = [lambda w: w.close(None), lambda w: w.reopen("It stopped again this morning.")]

    def run(i):
        with SessionLocal() as db:
            try:
                service._run(db, user(db, world.employee), gid, steps[i])
                return True
            except Conflict:
                return False

    assert sorted(in_parallel(2, run)) == [False, True]


def test_assigning_and_deactivating_at_once_never_leaves_an_inactive_handler(world):
    for _ in range(6):
        gid = uuid.UUID(world.at("UNDER_REVIEW"))
        handler = world.person(f"Racer {uuid.uuid4().hex[:8]}", "handler")

        def run(i, gid=gid, handler=handler):
            with SessionLocal() as db:
                admin = user(db, world.admin)
                try:
                    if i:
                        set_active(db, admin, uuid.UUID(handler.id), False)
                    else:
                        service._run(db, admin, gid, lambda w: w.assign(uuid.UUID(handler.id), None))
                    return True
                except AppError:
                    return False

        assert sorted(in_parallel(2, run)) == [False, True]


def test_two_administrators_cannot_deactivate_each_other(world):
    pair = [world.admin, world.admin2]

    def run(i):
        with SessionLocal() as db:
            try:
                set_active(db, user(db, pair[i]), uuid.UUID(pair[1 - i].id), False)
                return True
            except AppError:
                return False

    assert sorted(in_parallel(2, run)) == [False, True]


def test_a_locked_grievance_makes_others_wait(world, db):
    gid = uuid.UUID(world.at("SUBMITTED"))
    lock_grievance(db, user(db, world.admin), gid)
    with SessionLocal() as second:
        second.execute(text("SET lock_timeout = '200ms'"))
        with pytest.raises(Exception, match="lock timeout"):
            lock_grievance(second, user(second, world.admin2), gid)


def test_status_always_equals_the_last_timeline_step(world, db):
    for status in Status:
        world.at(status)
    for g in db.scalars(select(Grievance)):
        steps = db.scalars(
            select(GrievanceEvent)
            .where(GrievanceEvent.grievance_id == g.id, GrievanceEvent.to_status.is_not(None))
            .order_by(GrievanceEvent.seq)
        ).all()
        assert steps[-1].to_status == g.status
        assert all(a.to_status == b.from_status for a, b in pairwise(steps))


def test_no_duplicate_notifications(world, db):
    world.at("CLOSED")
    pairs = db.execute(select(Notification.user_id, Notification.event_id)).all()
    actors = dict(db.execute(select(GrievanceEvent.id, GrievanceEvent.actor_id)).all())
    assert len(pairs) == len(set(pairs)) > 0
    assert all(actors[event] != person for person, event in pairs)
