import uuid

from app.schemas.common import Description, In, Out, Timestamp, cleaned, matching


class DepartmentInput(In):
    code: matching(r"[A-Z]{2,6}", "Use 2 to 6 letters.", str.upper)
    name: cleaned(3, 60, "Enter a department name.", "Keep the name under 60 characters.")
    description: Description = ""
    is_active: bool = True


class LocationInput(In):
    name: cleaned(3, 60, "Enter a location name.", "Keep the name under 60 characters.")
    description: Description = ""
    is_active: bool = True


class CategoryInput(In):
    name: cleaned(3, 60, "Enter a category name.", "Keep the name under 60 characters.")
    description: Description = ""
    responsible_department_id: uuid.UUID | None = None
    is_active: bool = True


class _SetupOut(Out):
    id: uuid.UUID
    name: str
    description: str
    is_active: bool
    created_at: Timestamp


class DepartmentOut(_SetupOut):
    code: str
    employee_count: int
    handler_count: int
    open_grievances: int


class LocationOut(_SetupOut):
    employee_count: int
    open_grievances: int


class CategoryOut(_SetupOut):
    responsible_department_id: uuid.UUID | None
    grievance_count: int
    open_grievances: int
