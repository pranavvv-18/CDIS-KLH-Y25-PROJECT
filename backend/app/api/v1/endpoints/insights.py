import uuid
from typing import Annotated

from fastapi import APIRouter, Query
from sqlalchemy import func, update

from app.core.exceptions import NotFound
from app.core.permissions import DB, AdminUser, CurrentUser
from app.db.base import utcnow
from app.db.models import Notification
from app.repositories import insights
from app.schemas.insights import ActivityItem, AdminDashboard, NotificationOut, Report, ReportParams, Totals

router = APIRouter()


@router.get("/notifications", tags=["Notifications"])
def list_notifications(user: CurrentUser, db: DB) -> list[NotificationOut]:
    """The caller's latest 200, newest first."""
    return insights.notifications(db, user.id)


@router.post("/notifications/read-all", status_code=204, tags=["Notifications"])
def mark_all_read(user: CurrentUser, db: DB) -> None:
    db.execute(update(Notification).where(Notification.user_id == user.id, Notification.read_at.is_(None)).values(read_at=utcnow()))
    db.commit()


@router.post("/notifications/{notification_id}/read", status_code=204, tags=["Notifications"])
def mark_read(notification_id: uuid.UUID, user: CurrentUser, db: DB) -> None:
    query = update(Notification).where(Notification.id == notification_id, Notification.user_id == user.id)
    if not db.execute(query.values(read_at=func.coalesce(Notification.read_at, utcnow()))).rowcount:
        raise NotFound("Notification not found.")
    db.commit()


@router.get("/activity", tags=["Analytics"])
def recent_activity(user: CurrentUser, db: DB, limit: Annotated[int, Query(ge=1, le=100)] = 8) -> list[ActivityItem]:
    return insights.activity(db, user, limit)


@router.get("/analytics/me", tags=["Analytics"])
def my_totals(user: CurrentUser, db: DB) -> Totals:
    return insights.my_totals(db, user)


@router.get("/analytics/dashboard", tags=["Analytics"])
def admin_dashboard(_admin: AdminUser, db: DB) -> AdminDashboard:
    return insights.dashboard(db)


@router.get("/analytics/report", tags=["Analytics"])
def report(params: Annotated[ReportParams, Query()], _admin: AdminUser, db: DB) -> Report:
    return insights.report(db, params)
