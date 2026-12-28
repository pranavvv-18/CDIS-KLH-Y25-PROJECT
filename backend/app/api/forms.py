"""
Reads request bodies that may carry files. Sign-in is checked before the body
is parsed, and every upload is checked by its contents.
"""

import json
from typing import Any

from fastapi import Request
from fastapi.exceptions import RequestValidationError
from pydantic import TypeAdapter, ValidationError
from starlette.concurrency import run_in_threadpool

from app.core.exceptions import BadRequest, Invalid
from app.core.permissions import CurrentUser, EmployeeUser
from app.schemas.grievances import CreateGrievanceInput, GrievanceAction
from app.storage.validation import MAX_FILES, CheckedFile, check_file

_action = TypeAdapter(GrievanceAction)


def _validated(validate, data: Any):
    try:
        return validate(data)
    except ValidationError as err:
        raise RequestValidationError(err.errors()) from err


async def _read_form(request: Request) -> tuple[dict[str, str], list[CheckedFile]]:
    async with request.form(max_files=MAX_FILES + 5, max_fields=20) as form:
        fields = {k: v for k, v in form.items() if isinstance(v, str)}
        uploads = [f for f in form.getlist("attachments") if not isinstance(f, str)]
        if len(uploads) > MAX_FILES:
            raise Invalid(f"A grievance can have at most {MAX_FILES} files.", "attachments")
        contents = [(f.filename, f.content_type, await f.read()) for f in uploads]
    return fields, [await run_in_threadpool(check_file, *c) for c in contents]


async def submission(request: Request, _user: EmployeeUser) -> tuple[CreateGrievanceInput, list[CheckedFile]]:
    if not request.headers.get("content-type", "").startswith("multipart/form-data"):
        raise BadRequest("Send this request as multipart/form-data.")
    fields, files = await _read_form(request)
    return _validated(CreateGrievanceInput.model_validate, fields), files


async def workflow_action(request: Request, _user: CurrentUser) -> tuple[GrievanceAction, list[CheckedFile]]:
    files: list[CheckedFile] = []
    if request.headers.get("content-type", "").startswith("multipart/form-data"):
        data, files = await _read_form(request)
    else:
        try:
            data = await request.json()
        except (json.JSONDecodeError, UnicodeDecodeError) as err:
            raise BadRequest("The request body is not valid JSON.") from err
    return _validated(_action.validate_python, data), files


def _schema(model: TypeAdapter) -> dict:
    schema = model.json_schema(by_alias=True)
    definitions = schema.pop("$defs", {})

    def inline(node):
        if isinstance(node, dict):
            if "$ref" in node:
                return inline(definitions[node["$ref"].rsplit("/", 1)[-1]])
            return {k: inline(v) for k, v in node.items() if k != "discriminator"}
        return [inline(v) for v in node] if isinstance(node, list) else node

    return inline(schema)


_create_schema = _schema(TypeAdapter(CreateGrievanceInput))
_create_schema["properties"]["attachments"] = {"type": "array", "maxItems": MAX_FILES, "items": {"type": "string", "format": "binary"}}

# Shown in /docs, because these two bodies are read by hand above.
SUBMISSION_DOCS = {"requestBody": {"required": True, "content": {"multipart/form-data": {"schema": _create_schema}}}}
ACTION_DOCS = {
    "requestBody": {
        "required": True,
        "description": "JSON, or multipart/form-data when PROVIDE_INFO has files (sent as `attachments`).",
        "content": {"application/json": {"schema": _schema(_action), "example": {"type": "START_REVIEW"}}},
    }
}
