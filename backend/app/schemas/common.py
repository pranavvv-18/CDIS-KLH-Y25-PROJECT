"""
Shared schema pieces. Python is snake_case; JSON is camelCase, which is what the
frontend types, the query parameters and the form field names already use.
"""

import re
import uuid
from datetime import UTC, datetime
from typing import Annotated, Any, TypeVar

from pydantic import AfterValidator, BaseModel, BeforeValidator, ConfigDict, PlainSerializer
from pydantic.alias_generators import to_camel

from app.core.config import get_settings
from app.workflows.lifecycle import Role

T = TypeVar("T")


class Out(BaseModel):
    """Responses list their fields explicitly, so a new database column never leaks by accident."""

    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True, from_attributes=True)


class In(BaseModel):
    """Requests keep only the fields declared here. Anything else a client sends is dropped."""

    model_config = ConfigDict(alias_generator=to_camel, extra="ignore")


def _iso(value: datetime) -> str:
    return value.astimezone(UTC).isoformat(timespec="milliseconds").replace("+00:00", "Z")


Timestamp = Annotated[datetime, PlainSerializer(_iso, return_type=str)]


def cleaned(minimum: int, maximum: int, too_short: str, too_long: str | None = None) -> Any:
    """Trimmed text with the same messages the frontend forms show."""

    def check(v: str) -> str:
        v = v.strip()
        if len(v) < minimum:
            raise ValueError(too_short)
        if len(v) > maximum:
            raise ValueError(too_long or f"Keep this under {maximum:,} characters.")
        if "\x00" in v:
            raise ValueError("This text contains characters that cannot be stored.")
        return v

    return Annotated[str, AfterValidator(check)]


def matching(pattern: str, message: str, change=str) -> Any:
    def check(v: str) -> str:
        v = change(v.strip())
        if not re.fullmatch(pattern, v):
            raise ValueError(message)
        return v

    return Annotated[str, AfterValidator(check)]


def _work_email(v: str) -> str:
    v = v.strip().lower()
    if len(v) > 254 or not re.fullmatch(r"[a-z0-9._%+'-]+@[a-z0-9-]+(\.[a-z0-9-]+)+", v):
        raise ValueError("Enter a valid email address.")
    domain = get_settings().employee_email_domain
    if not v.endswith(f"@{domain}"):
        raise ValueError(f"Use an email ending in @{domain}.")
    return v


def _password(v: str) -> str:
    if len(v) < 8:
        raise ValueError("Use at least 8 characters.")
    if len(v) > 128:
        raise ValueError("Keep the password under 128 characters.")
    if not re.search(r"[A-Za-z]", v):
        raise ValueError("Include at least one letter.")
    if not re.search(r"\d", v):
        raise ValueError("Include at least one number.")
    return v


def _phone(v: str | None) -> str | None:
    v = (v or "").strip()
    if v and not re.fullmatch(r"[+\d][\d\s-]{7,18}", v):
        raise ValueError("Enter a valid phone number, or leave it empty.")
    return v or None


WorkEmail = Annotated[str, AfterValidator(_work_email)]
NewPassword = Annotated[str, AfterValidator(_password)]
Phone = Annotated[str | None, AfterValidator(_phone)]
FullName = cleaned(3, 80, "Enter the full name.", "Keep the name under 80 characters.")
EmployeeCode = matching(r"[A-Z]{2,6}-\d{3,6}", "Use the format DEMO-2045.", str.upper)
Designation = cleaned(2, 60, "Enter a job title.", "Keep the job title under 60 characters.")
Description = cleaned(0, 200, "", "Keep the description under 200 characters.")
# Free text in workflow steps. Minimum lengths are checked by the workflow engine.
LongText = cleaned(0, 2000, "", "Keep the text under 2,000 characters.")


def _all_to_none(v: Any) -> Any:
    """The frontend sends `all`, or nothing, when a filter is off."""
    return None if v in ("", "all") else v


Filter = Annotated[T | None, BeforeValidator(_all_to_none)]


class NamedRef(Out):
    id: uuid.UUID
    name: str


class UserRef(Out):
    # The text "withheld" replaces the ID when a handler views a confidential grievance.
    id: uuid.UUID | str
    full_name: str
    role: Role


class ErrorBody(Out):
    status: int
    message: str
    field: str | None = None
