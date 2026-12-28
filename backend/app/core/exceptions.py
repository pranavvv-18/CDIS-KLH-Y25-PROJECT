"""Errors the API reports on purpose. The body matches the frontend's ApiError."""


class AppError(Exception):
    status = 400

    def __init__(self, message: str, field: str | None = None):
        super().__init__(message)
        self.message = message
        self.field = field


class BadRequest(AppError):
    status = 400


class Unauthenticated(AppError):
    status = 401

    def __init__(self, message: str = "Your session has ended. Sign in again."):
        super().__init__(message)


class Forbidden(AppError):
    status = 403

    def __init__(self, message: str = "You do not have permission to do that."):
        super().__init__(message)


class NotFound(AppError):
    status = 404


class Conflict(AppError):
    status = 409


class PayloadTooLarge(AppError):
    status = 413


class Invalid(AppError):
    status = 422


class TooManyRequests(AppError):
    status = 429

    def __init__(self, retry_after: int):
        super().__init__("Too many attempts. Wait a few minutes and try again.")
        self.retry_after = retry_after
