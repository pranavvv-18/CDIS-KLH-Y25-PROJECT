from contextlib import suppress

from fastapi import APIRouter, BackgroundTasks, Request, Response

from app.core.config import get_settings
from app.core.exceptions import Forbidden, Unauthenticated
from app.core.permissions import DB, CurrentCaller, CurrentUser
from app.core.rate_limit import limiter
from app.core.security import read_access_token
from app.schemas.users import (
    LoginInput,
    PasswordChangeInput,
    PasswordResetConfirmInput,
    PasswordResetInput,
    RegisterInput,
    RegistrationOptions,
    SessionOut,
    UserOut,
)
from app.services import auth as service

router = APIRouter(prefix="/auth", tags=["Sign-in"])

COOKIE = "ael_refresh"
COOKIE_PATH = "/api/v1/auth"  # Sent to these endpoints only.
MINUTE = 60


def _address(request: Request) -> str:
    return request.client.host if request.client else "unknown"


def _check_origin(request: Request) -> None:
    """The cookie endpoints accept browser calls from the known frontend only. SameSite=Strict is the first guard."""
    origin = request.headers.get("origin")
    if origin and origin not in get_settings().cors_origins:
        raise Forbidden("This request came from an unknown site.")


def _respond(response: Response, issued: service.IssuedSession) -> SessionOut:
    response.set_cookie(
        COOKIE,
        issued.refresh_token,
        expires=issued.expires_at if issued.remember else None,  # Otherwise it ends with the browser.
        path=COOKIE_PATH,
        httponly=True,
        secure=True,  # Browsers treat http://localhost as secure for this.
        samesite="strict",
    )
    return issued.body


def _clear(response: Response) -> None:
    response.delete_cookie(COOKIE, path=COOKIE_PATH, httponly=True, secure=True, samesite="strict")


@router.post("/login")
def login(data: LoginInput, request: Request, response: Response, db: DB) -> SessionOut:
    address, account = _address(request), f"login:{_address(request)}:{data.email.strip().lower()[:254]}"
    limiter.hit(f"login:{address}", 100, 5 * MINUTE)
    limiter.hit(account, 8, 5 * MINUTE)
    issued = service.login(db, data.email, data.password, data.remember_me)
    limiter.clear(account)
    return _respond(response, issued)


@router.post("/register", status_code=201)
def register(data: RegisterInput, request: Request, response: Response, db: DB) -> SessionOut:
    """Creates an employee account. A `role` in the body is ignored."""
    limiter.hit(f"register:{_address(request)}", 20, 60 * MINUTE)
    return _respond(response, service.register(db, data))


@router.get("/registration-options")
def registration_options(db: DB) -> RegistrationOptions:
    return service.registration_options(db)


@router.post("/refresh", responses={204: {"description": "No session cookie, so nothing to restore"}}, response_model=SessionOut)
def refresh(request: Request, response: Response, db: DB):
    """Exchange the session cookie for a new access token. The cookie is replaced each time."""
    _check_origin(request)
    secret = request.cookies.get(COOKIE)
    if not secret:
        return Response(status_code=204)
    return _respond(response, service.refresh(db, secret))


@router.post("/logout", status_code=204)
def logout(request: Request, response: Response, db: DB) -> None:
    """Works with an expired access token too, so signing out never fails."""
    _check_origin(request)
    session_id = None
    scheme, _, token = request.headers.get("authorization", "").partition(" ")
    if scheme.lower() == "bearer":
        with suppress(Unauthenticated):
            session_id = read_access_token(token)[1]
    service.logout(db, request.cookies.get(COOKIE), session_id)
    _clear(response)


@router.get("/me")
def me(user: CurrentUser) -> UserOut:
    return user


@router.post("/change-password", status_code=204)
def change_password(data: PasswordChangeInput, caller: CurrentCaller, db: DB) -> None:
    """Also signs the account out everywhere else."""
    limiter.hit(f"change-password:{caller.user.id}", 10, 15 * MINUTE)
    service.change_password(db, caller, data.current_password, data.new_password)


@router.post("/password-reset", status_code=204)
def request_password_reset(data: PasswordResetInput, request: Request, tasks: BackgroundTasks) -> None:
    """The answer is the same whether or not the account exists."""
    limiter.hit(f"reset:{_address(request)}", 10, 15 * MINUTE)
    tasks.add_task(service.request_password_reset, data.email[:254])


@router.post("/password-reset/confirm", status_code=204)
def confirm_password_reset(data: PasswordResetConfirmInput, request: Request, db: DB) -> None:
    limiter.hit(f"reset-confirm:{_address(request)}", 20, 15 * MINUTE)
    service.confirm_password_reset(db, data.token, data.new_password)
