"""Turns every failure into the frontend's error shape: status, message and, for a form field, field."""

import logging

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from sqlalchemy.exc import IntegrityError, OperationalError
from starlette.exceptions import HTTPException

from app.core.exceptions import AppError, TooManyRequests
from app.core.middleware import error_body

logger = logging.getLogger("app.errors")

# Unique constraints that two simultaneous requests can still reach.
_DUPLICATES = {
    "uq_users_email": ("An account with this email already exists.", "email"),
    "uq_users_employee_code": ("This employee ID is already registered.", "employeeCode"),
    "uq_departments_code": ("This code is already used.", "code"),
    "uq_departments_name_lower": ("A department with this name already exists.", "name"),
    "uq_locations_name_lower": ("A location with this name already exists.", "name"),
    "uq_categories_name_lower": ("A category with this name already exists.", "name"),
}


def _respond(status: int, message: str, field: str | None = None, headers: dict | None = None) -> JSONResponse:
    return JSONResponse(error_body(status, message, field), status, headers)


def _on_app_error(_: Request, err: AppError) -> JSONResponse:
    headers = {"Retry-After": str(err.retry_after)} if isinstance(err, TooManyRequests) else None
    return _respond(err.status, err.message, err.field, headers)


def _on_invalid_request(_: Request, err: RequestValidationError) -> JSONResponse:
    first = err.errors()[0]
    location = [str(p) for p in first["loc"]]
    if first["type"] == "json_invalid":
        return _respond(400, "The request body is not valid JSON.")
    if location[:1] == ["path"]:  # An ID that cannot exist is simply not found.
        return _respond(404, "Not found.")
    names = [p for p in location if p not in ("body", "query") and not p.isupper()]
    field = names[-1] if names else None
    if first["type"] == "value_error":
        message = first["msg"].removeprefix("Value error, ")
    elif first["type"] in ("missing", "string_too_short"):
        message = f"{field or 'A field'} is required."
    elif first["type"].startswith("union_tag"):
        message, field = "Choose a known action type.", "type"
    elif first["type"].startswith("uuid"):
        message = "Choose an option from the list."
    else:
        message = first["msg"]
    return _respond(422, message, field)


def _on_http_error(_: Request, err: HTTPException) -> JSONResponse:
    return _respond(err.status_code, str(err.detail), headers=err.headers)


def _on_integrity_error(_: Request, err: IntegrityError) -> JSONResponse:
    constraint = getattr(getattr(err.orig, "diag", None), "constraint_name", None)
    logger.warning("Refused by database constraint %s", constraint)  # Never the values.
    return _respond(409, *_DUPLICATES.get(constraint, ("This conflicts with a change made at the same time. Refresh and try again.",)))


def _on_database_unavailable(_: Request, err: OperationalError) -> JSONResponse:
    logger.error("Database unavailable: %s", type(err.orig).__name__)
    return _respond(503, "The service is busy. Please try again in a moment.", headers={"Retry-After": "5"})


def add_error_handlers(app: FastAPI) -> None:
    app.add_exception_handler(AppError, _on_app_error)
    app.add_exception_handler(RequestValidationError, _on_invalid_request)
    app.add_exception_handler(HTTPException, _on_http_error)
    app.add_exception_handler(IntegrityError, _on_integrity_error)
    app.add_exception_handler(OperationalError, _on_database_unavailable)
