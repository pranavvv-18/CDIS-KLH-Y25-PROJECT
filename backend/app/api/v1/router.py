from fastapi import APIRouter

from app.api.v1.endpoints import attachments, auth, grievances, insights, setup, users
from app.schemas.common import ErrorBody

_ERRORS = {
    401: "Not signed in, or the session ended",
    403: "Signed in, but not allowed",
    404: "Missing, or not visible to the caller",
    409: "Conflicts with the current data or status",
    422: "Invalid input",
}

api_router = APIRouter(prefix="/api/v1", responses={code: {"model": ErrorBody, "description": text} for code, text in _ERRORS.items()})
for module in (auth, users, grievances, attachments, setup, insights):
    api_router.include_router(module.router)
