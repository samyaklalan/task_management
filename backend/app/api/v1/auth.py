"""AUTH-1 to AUTH-6: sign-up, login, sessions, password reset (docs/api.md, section 8).

Routers stay thin: validate the body (the schema does that), call the
service, return its result. Token responses are never cached.
"""

from fastapi import APIRouter, Response, status

from app.api.deps import EmailSenderDep, SessionDep
from app.schemas.auth import (
    LoginRequest,
    LoginResponse,
    MessageResponse,
    PasswordResetConfirm,
    PasswordResetRequest,
    RefreshRequest,
    RegisterRequest,
    TokenResponse,
)
from app.schemas.common import ErrorResponse
from app.services import auth as auth_service

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post(
    "/register",
    status_code=status.HTTP_201_CREATED,
    summary="Sign up: new organization and its first admin (AUTH-1)",
    responses={409: {"model": ErrorResponse, "description": "Email or slug already taken"}},
)
async def register(body: RegisterRequest, session: SessionDep, response: Response) -> LoginResponse:
    response.headers["Cache-Control"] = "no-store"
    return await auth_service.register(session, body)


@router.post(
    "/login",
    summary="Log in with email and password (AUTH-2)",
    responses={401: {"model": ErrorResponse, "description": "invalid_credentials"}},
)
async def login(body: LoginRequest, session: SessionDep, response: Response) -> LoginResponse:
    response.headers["Cache-Control"] = "no-store"
    return await auth_service.login(session, body)


@router.post(
    "/refresh",
    summary="New tokens for a refresh token; the old one stops working (AUTH-3)",
    responses={
        401: {"model": ErrorResponse, "description": "invalid_token or token_reused"},
        409: {"model": ErrorResponse, "description": "token_already_rotated: retry"},
    },
)
async def refresh(body: RefreshRequest, session: SessionDep, response: Response) -> TokenResponse:
    response.headers["Cache-Control"] = "no-store"
    return await auth_service.refresh(session, body)


@router.post(
    "/logout",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="End this session (AUTH-4). Always 204, even for unknown tokens.",
)
async def logout(body: RefreshRequest, session: SessionDep) -> None:
    await auth_service.logout(session, body)


@router.post(
    "/password-reset/request",
    status_code=status.HTTP_202_ACCEPTED,
    summary="Email a password-reset link (AUTH-5). Same answer for every email.",
)
async def request_password_reset(
    body: PasswordResetRequest, session: SessionDep, email_sender: EmailSenderDep
) -> MessageResponse:
    return await auth_service.request_password_reset(session, body, email_sender)


@router.post(
    "/password-reset/confirm",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Set a new password with a reset link; logs out every device (AUTH-6)",
    responses={401: {"model": ErrorResponse, "description": "invalid_token"}},
)
async def confirm_password_reset(body: PasswordResetConfirm, session: SessionDep) -> None:
    await auth_service.confirm_password_reset(session, body)
