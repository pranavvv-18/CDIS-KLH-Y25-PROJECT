"""Counts and trends, calculated by PostgreSQL from the grievance records."""

import uuid
from datetime import date, datetime, time, timedelta

from sqlalchemy import ColumnElement, and_, func, select
from sqlalchemy.orm import Session

from app.core.config import get_settings
from app.core.permissions import visible_to
from app.db.base import utcnow
from app.db.models import Category, Department, Grievance, GrievanceEvent, Location, Notification, User
from app.repositories.grievances import is_open, is_overdue, person_columns, person_ref, readable_events
from app.schemas.common import NamedRef
from app.schemas.grievances import HandlerRef, HandlerWorkload
from app.schemas.insights import (
    ActivityItem,
    AdminDashboard,
    BreakdownRow,
    NotificationOut,
    Report,
    ReportParams,
    Totals,
    TrendBucket,
)
from app.workflows.lifecycle import OPEN_STATUSES, STATUS_GROUPS, Priority, Role, Status

COMPLETED = STATUS_GROUPS["completed"]
AWAITING = STATUS_GROUPS["awaiting_assignment"]
days_to_resolve = func.extract("epoch", Grievance.resolved_at - Grievance.created_at) / 86400


def _count(condition: ColumnElement[bool]) -> ColumnElement[int]:
    return func.count().filter(condition)


def _rounded(value) -> float | None:
    return None if value is None else round(float(value), 1)


def totals(db: Session, *conditions) -> Totals:
    rows = db.execute(
        select(Grievance.status, func.count(), _count(is_overdue(utcnow()))).where(*conditions).group_by(Grievance.status)
    ).all()
    by_status = dict.fromkeys(Status, 0) | {status: n for status, n, _ in rows}
    return Totals(
        total=sum(by_status.values()),
        open=sum(by_status[s] for s in OPEN_STATUSES),
        overdue=sum(late for _, _, late in rows),
        resolved=sum(by_status[s] for s in COMPLETED),
        rejected=by_status[Status.REJECTED],
        unassigned=sum(by_status[s] for s in AWAITING),
        pending_employee=by_status[Status.PENDING_EMPLOYEE],
        escalated=by_status[Status.ESCALATED],
        by_status=by_status,
    )


def my_totals(db: Session, viewer: User) -> Totals:
    return totals(db, visible_to(viewer))


def _by_priority(db: Session, *conditions) -> dict[Priority, int]:
    rows = db.execute(select(Grievance.priority, func.count()).where(*conditions).group_by(Grievance.priority)).all()
    return dict.fromkeys(Priority, 0) | {p: n for p, n in rows}


def _breakdown(db: Session, column, model, name, *conditions) -> list[BreakdownRow]:
    total = func.count()
    rows = db.execute(
        select(
            column,
            name,
            total,
            _count(is_open()),
            _count(is_overdue(utcnow())),
            _count(Grievance.status.in_(COMPLETED)),
            _count(Grievance.status == Status.REJECTED),
        )
        .select_from(Grievance)
        .outerjoin(model, model.id == column)
        .where(*conditions)
        .group_by(column, name)
        .order_by(total.desc(), name)
    )
    return [
        BreakdownRow(id=str(i or "none"), name=n or "Not yet assigned", total=t, open=o, overdue=late, resolved=res, rejected=rej)
        for i, n, t, o, late, res, rej in rows
    ]


# ---- Trends ------------------------------------------------------------------


def _bucket_start(day: date, grain: str) -> date:
    if grain == "month":
        return day.replace(day=1)
    return day - timedelta(days=day.weekday()) if grain == "week" else day  # Weeks start on Monday.


def _next_bucket(day: date, grain: str) -> date:
    if grain == "month":
        return (day.replace(day=28) + timedelta(days=4)).replace(day=1)
    return day + timedelta(days=7 if grain == "week" else 1)


def _midnight(day: date) -> datetime:
    return datetime.combine(day, time.min, tzinfo=get_settings().tz)


def _within(column, first: date, last: date) -> ColumnElement[bool]:
    """Whole days on the organisation's calendar, both ends included."""
    return and_(column >= _midnight(first), column < _midnight(last + timedelta(days=1)))


def _trend(db: Session, first: date, last: date, grain: str, *conditions) -> list[TrendBucket]:
    """A grievance can count in two buckets: when it was submitted and when it was resolved."""

    def grouped(column, *extra):
        # date_trunc on a local timestamp, so a bucket starts at local midnight.
        bucket = func.date_trunc(grain, func.timezone(get_settings().organisation_timezone, column)).label("bucket")
        query = select(bucket, func.count(), *extra).where(_within(column, first, last), *conditions).group_by("bucket")
        return {row[0].date(): row for row in db.execute(query)}

    submitted = grouped(Grievance.created_at)
    resolved = grouped(Grievance.resolved_at, func.avg(days_to_resolve))
    buckets = []
    start = _bucket_start(first, grain)
    while start <= last:
        done = resolved.get(start)
        buckets.append(
            TrendBucket(
                period=start,
                label=f"{start:%b %y}" if grain == "month" else f"{start.day} {start:%b}",
                submitted=submitted[start][1] if start in submitted else 0,
                resolved=done[1] if done else 0,
                avg_days=_rounded(done[2]) if done else None,
            )
        )
        start = _next_bucket(start, grain)
    return buckets


# ---- Administrator views --------------------------------------------------------


def dashboard(db: Session) -> AdminDashboard:
    now = utcnow()
    today = now.astimezone(get_settings().tz).date()
    first = today.replace(day=1)
    for _ in range(5):
        first = (first - timedelta(days=1)).replace(day=1)
    return AdminDashboard(
        totals=totals(db),
        new_this_week=db.scalar(select(func.count(Grievance.id)).where(Grievance.created_at >= now - timedelta(days=7))) or 0,
        open_by_priority=_by_priority(db, is_open()),
        by_department=_breakdown(db, Grievance.department_id, Department, Department.name),
        by_category=_breakdown(db, Grievance.category_id, Category, Category.name),
        trend=_trend(db, first, today, "month"),
    )


def report(db: Session, p: ReportParams) -> Report:
    scope = []
    if p.department_id:
        scope.append(Grievance.department_id == p.department_id)
    if p.category_id:
        scope.append(Grievance.category_id == p.category_id)
    # Submitted in the period. The trend also counts older grievances resolved in it.
    rows = [*scope, _within(Grievance.created_at, p.from_, p.to)]
    days = (p.to - p.from_).days + 1
    average, on_time = db.execute(
        select(
            func.avg(days_to_resolve),
            _count(Grievance.resolved_at <= Grievance.due_at) * 1.0 / func.nullif(func.count(), 0),
        ).where(Grievance.status.in_(COMPLETED), *rows)
    ).one()
    params = {"from": p.from_.isoformat(), "to": p.to.isoformat()}
    params |= {"departmentId": str(p.department_id or "all"), "categoryId": str(p.category_id or "all")}
    return Report(
        params=params,
        totals=totals(db, *rows),
        by_priority=_by_priority(db, *rows),
        by_department=_breakdown(db, Grievance.department_id, Department, Department.name, *rows),
        by_category=_breakdown(db, Grievance.category_id, Category, Category.name, *rows),
        by_location=_breakdown(db, Grievance.location_id, Location, Location.name, *rows),
        by_handler=_breakdown(db, Grievance.handler_id, User, User.full_name, *rows),
        trend=_trend(db, p.from_, p.to, "day" if days <= 31 else "week" if days <= 120 else "month", *scope),
        avg_resolution_days=_rounded(average),
        on_time_rate=None if on_time is None else float(on_time),
    )


def workload(db: Session) -> list[HandlerWorkload]:
    open_count = _count(is_open())
    rows = db.execute(
        select(
            User,
            Department,
            open_count,
            *(_count(Grievance.status == s) for s in (Status.ASSIGNED, Status.IN_PROGRESS, Status.PENDING_EMPLOYEE, Status.ESCALATED)),
            _count(is_overdue(utcnow())),
            _count(Grievance.status.in_(COMPLETED)),
        )
        .join(Department, Department.id == User.department_id)
        .outerjoin(Grievance, Grievance.handler_id == User.id)
        .where(User.role == Role.HANDLER)
        .group_by(User.id, Department.id)
        .order_by(open_count.desc(), User.full_name)
    )
    return [
        HandlerWorkload(
            handler=HandlerRef(
                id=u.id, full_name=u.full_name, role=u.role, designation=u.designation, department=NamedRef(id=d.id, name=d.name)
            ),
            is_active=u.is_active,
            open=n,
            newly_assigned=assigned,
            in_progress=working,
            pending_employee=pending,
            escalated=escalated,
            overdue=late,
            completed=done,
        )
        for u, d, n, assigned, working, pending, escalated, late, done in rows
    ]


# ---- Activity and notifications ----------------------------------------------------


def activity(db: Session, viewer: User, limit: int) -> list[ActivityItem]:
    rows = db.execute(
        select(GrievanceEvent, Grievance.reference, Grievance.title, *person_columns(viewer))
        .join(Grievance, Grievance.id == GrievanceEvent.grievance_id)
        .join(User, User.id == GrievanceEvent.actor_id)
        .where(visible_to(viewer), *readable_events(viewer))
        .order_by(GrievanceEvent.at.desc(), GrievanceEvent.seq.desc())
        .limit(limit)
    )
    return [
        ActivityItem(
            id=e.id,
            grievance_id=e.grievance_id,
            reference=r.reference,
            title=r.title,
            type=e.type,
            to_status=e.to_status,
            body=e.body,
            actor=person_ref(r),
            at=e.at,
        )
        for r in rows
        for e in (r[0],)
    ]


NOTIFICATION_LIMIT = 200


def notifications(db: Session, user_id: uuid.UUID) -> list[NotificationOut]:
    rows = db.execute(
        select(Notification, Grievance.reference, Grievance.title, GrievanceEvent.type)
        .join(Grievance, Grievance.id == Notification.grievance_id)
        .join(GrievanceEvent, GrievanceEvent.id == Notification.event_id)
        .where(Notification.user_id == user_id)
        .order_by(Notification.at.desc(), GrievanceEvent.seq.desc())
        .limit(NOTIFICATION_LIMIT)
    )
    return [
        NotificationOut(
            id=n.id,
            grievance_id=n.grievance_id,
            reference=reference,
            type=kind,
            title=n.title,
            body=title,
            at=n.at,
            is_read=bool(n.read_at),
        )
        for n, reference, title, kind in rows
    ]
