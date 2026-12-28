import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, Query

from app.api.forms import ACTION_DOCS, SUBMISSION_DOCS, submission, workflow_action
from app.core.permissions import DB, AdminUser, CurrentUser, EmployeeUser
from app.repositories import grievances as repository
from app.repositories import insights
from app.schemas.grievances import (
    AssignInput,
    CreateGrievanceInput,
    GrievanceAction,
    GrievanceDetail,
    GrievanceListParams,
    GrievancePage,
    HandlerWorkload,
    PriorityInput,
    RemarkInput,
)
from app.services import grievances as service
from app.storage.validation import CheckedFile

router = APIRouter(tags=["Grievances"])


@router.get("/grievances")
def list_grievances(params: Annotated[GrievanceListParams, Query()], user: CurrentUser, db: DB) -> GrievancePage:
    """Limited to what the caller may see."""
    return repository.list_grievances(db, user, params)


@router.post("/grievances", status_code=201, openapi_extra=SUBMISSION_DOCS)
def submit_grievance(
    body: Annotated[tuple[CreateGrievanceInput, list[CheckedFile]], Depends(submission)], user: EmployeeUser, db: DB
) -> GrievanceDetail:
    return service.submit(db, user, *body)


@router.get("/grievances/{grievance_id}")
def get_grievance(grievance_id: uuid.UUID, user: CurrentUser, db: DB) -> GrievanceDetail:
    return repository.get_detail(db, user, grievance_id)


@router.patch("/grievances/{grievance_id}")
def set_priority(grievance_id: uuid.UUID, data: PriorityInput, admin: AdminUser, db: DB) -> GrievanceDetail:
    """Priority is the only field that can be set directly. Status changes go through actions."""
    return service.set_priority(db, admin, grievance_id, data.priority)


@router.post("/grievances/{grievance_id}/actions", openapi_extra=ACTION_DOCS)
def perform_action(
    grievance_id: uuid.UUID,
    body: Annotated[tuple[GrievanceAction, list[CheckedFile]], Depends(workflow_action)],
    user: CurrentUser,
    db: DB,
) -> GrievanceDetail:
    return service.act(db, user, grievance_id, *body)


@router.post("/grievances/{grievance_id}/remarks")
def add_remark(grievance_id: uuid.UUID, data: RemarkInput, user: CurrentUser, db: DB) -> GrievanceDetail:
    return service.add_remark(db, user, grievance_id, data)


@router.put("/grievances/{grievance_id}/assignment")
def assign_handler(grievance_id: uuid.UUID, data: AssignInput, admin: AdminUser, db: DB) -> GrievanceDetail:
    return service.assign(db, admin, grievance_id, data)


@router.get("/assignments/workload", tags=["Analytics"])
def handler_workload(_admin: AdminUser, db: DB) -> list[HandlerWorkload]:
    return insights.workload(db)
