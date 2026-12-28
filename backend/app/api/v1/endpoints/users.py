import uuid
from typing import Annotated

from fastapi import APIRouter, Query

from app.core.permissions import DB, AdminUser, CurrentUser
from app.schemas.users import ProfileInput, UserActiveInput, UserInput, UserListParams, UserOut
from app.services import users as service

router = APIRouter(prefix="/users", tags=["Users"])


@router.patch("/me")
def update_my_profile(data: ProfileInput, user: CurrentUser, db: DB) -> UserOut:
    return service.update_profile(db, user, data)


@router.get("")
def list_users(params: Annotated[UserListParams, Query()], _admin: AdminUser, db: DB) -> list[UserOut]:
    return service.list_users(db, params)


@router.post("", status_code=201)
def create_user(data: UserInput, _admin: AdminUser, db: DB) -> UserOut:
    """The new user is sent a link to choose their own password."""
    return service.create_user(db, data)


@router.put("/{user_id}")
def update_user(user_id: uuid.UUID, data: UserInput, admin: AdminUser, db: DB) -> UserOut:
    return service.update_user(db, admin, user_id, data)


@router.patch("/{user_id}")
def set_user_active(user_id: uuid.UUID, data: UserActiveInput, admin: AdminUser, db: DB) -> UserOut:
    return service.set_active(db, admin, user_id, data.is_active)
