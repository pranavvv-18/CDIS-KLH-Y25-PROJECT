import uuid

from app.schemas.common import Designation, EmployeeCode, Filter, FullName, In, NamedRef, NewPassword, Out, Phone, Timestamp, WorkEmail
from app.workflows.lifecycle import Role


class UserOut(Out):
    id: uuid.UUID
    role: Role
    full_name: str
    email: str
    phone: str | None
    employee_code: str
    designation: str
    department_id: uuid.UUID
    location_id: uuid.UUID
    is_active: bool
    created_at: Timestamp


class UserInput(In):
    role: Role
    full_name: FullName
    email: WorkEmail
    phone: Phone = None
    employee_code: EmployeeCode
    designation: Designation
    department_id: uuid.UUID
    location_id: uuid.UUID


class UserActiveInput(In):
    is_active: bool


class UserListParams(In):
    role: Filter[Role] = None
    department_id: Filter[uuid.UUID] = None
    search: str = ""


class ProfileInput(In):
    full_name: FullName
    phone: Phone = None
    location_id: uuid.UUID


class LoginInput(In):
    email: str
    password: str
    remember_me: bool = False


class RegisterInput(In):
    """There is no role field: registration can only create employees."""

    full_name: FullName
    email: WorkEmail
    employee_code: EmployeeCode
    designation: Designation
    department_id: uuid.UUID
    location_id: uuid.UUID
    password: NewPassword


class PasswordChangeInput(In):
    current_password: str
    new_password: NewPassword


class PasswordResetInput(In):
    email: str


class PasswordResetConfirmInput(In):
    token: str
    new_password: NewPassword


class SessionOut(Out):
    user: UserOut
    access_token: str
    expires_at: Timestamp


class RegistrationOptions(Out):
    departments: list[NamedRef]
    locations: list[NamedRef]
