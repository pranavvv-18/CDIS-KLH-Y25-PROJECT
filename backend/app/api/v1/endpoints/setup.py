"""Departments, locations and categories. Anyone signed in can read them; only administrators can change them."""

import uuid

from fastapi import APIRouter

from app.core.permissions import DB, AdminUser, CurrentUser
from app.db.models import Category, Department, Location
from app.schemas.setup import CategoryInput, CategoryOut, DepartmentInput, DepartmentOut, LocationInput, LocationOut
from app.services import setup as service


def _routes(path: str, model, Input, Result) -> APIRouter:  # noqa: N803
    router = APIRouter(prefix=f"/{path}", tags=["Setup"])
    noun = service.NOUN[model]

    @router.get("", response_model=list[Result], summary=f"List {path}")
    def list_all(_user: CurrentUser, db: DB):
        return service.list_all(db, model)

    @router.post("", response_model=Result, status_code=201, summary=f"Add a {noun}")
    def create(data: Input, _admin: AdminUser, db: DB):
        return service.save(db, model, data)

    @router.put("/{record_id}", response_model=Result, summary=f"Change, activate or deactivate a {noun}")
    def update(record_id: uuid.UUID, data: Input, _admin: AdminUser, db: DB):
        return service.save(db, model, data, record_id)

    return router


router = APIRouter()
router.include_router(_routes("departments", Department, DepartmentInput, DepartmentOut))
router.include_router(_routes("locations", Location, LocationInput, LocationOut))
router.include_router(_routes("categories", Category, CategoryInput, CategoryOut))
