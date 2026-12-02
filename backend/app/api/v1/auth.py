from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.database import get_db
from app.core.dependencies import get_current_user
from app.core.security import revoke_refresh_token
from app.middleware.rate_limit import auth_rate_limiter
from app.models.user import User
from app.schemas.auth import (
    AuthResponse,
    LoginRequest,
    RefreshRequest,
    RegisterRequest,
    SendEmailVerificationResponse,
    UserSummary,
    VerifyEmailRequest,
)
from app.services.auth_service import AuthService
from app.services.email_service import (
    generate_and_store_otp,
    send_verification_email,
    verify_otp,
)

router = APIRouter(prefix="/auth", tags=["Authentication"])
REFRESH_COOKIE_NAME = "abhaya_refresh_token"


def _set_refresh_cookie(response: Response, refresh_token: str) -> None:
    settings = get_settings()
    response.set_cookie(
        key=REFRESH_COOKIE_NAME,
        value=refresh_token,
        httponly=True,
        secure=settings.cookie_secure,
        samesite="none" if settings.cookie_secure else "lax",
        max_age=settings.refresh_token_expire_days * 86400,
        path=f"{settings.api_v1_prefix}/auth",
    )


@router.post(
    "/register",
    response_model=AuthResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(auth_rate_limiter)],
)
async def register(
    payload: RegisterRequest,
    response: Response,
    db: AsyncSession = Depends(get_db),
) -> AuthResponse:
    """Register a new user account and issue session tokens."""
    user, access_token, refresh_token = await AuthService(db).register(payload)
    _set_refresh_cookie(response, refresh_token)
    return AuthResponse(access_token=access_token, user=UserSummary.model_validate(user))


@router.post(
    "/login",
    response_model=AuthResponse,
    dependencies=[Depends(auth_rate_limiter)],
)
async def login(
    payload: LoginRequest,
    response: Response,
    db: AsyncSession = Depends(get_db),
) -> AuthResponse:
    """Authenticate with email and password."""
    user, access_token, refresh_token = await AuthService(db).login(payload)
    _set_refresh_cookie(response, refresh_token)
    return AuthResponse(access_token=access_token, user=UserSummary.model_validate(user))


@router.post(
    "/refresh",
    response_model=AuthResponse,
    dependencies=[Depends(auth_rate_limiter)],
)
async def refresh_session(
    request: Request,
    response: Response,
    payload: RefreshRequest | None = None,
    db: AsyncSession = Depends(get_db),
) -> AuthResponse:
    """Rotate refresh token and issue a fresh access token."""
    token = request.cookies.get(REFRESH_COOKIE_NAME) or (
        payload.refresh_token if payload else None
    )
    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Refresh token missing",
        )
    user, access_token, new_refresh = await AuthService(db).refresh(token)
    _set_refresh_cookie(response, new_refresh)
    return AuthResponse(access_token=access_token, user=UserSummary.model_validate(user))


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
async def logout(request: Request, response: Response) -> None:
    """Revoke refresh token and clear session cookie."""
    settings = get_settings()
    token = request.cookies.get(REFRESH_COOKIE_NAME)
    if token:
        revoke_refresh_token(token)
    response.delete_cookie(
        key=REFRESH_COOKIE_NAME,
        path=f"{settings.api_v1_prefix}/auth",
        secure=settings.cookie_secure,
        samesite="none" if settings.cookie_secure else "lax",
    )


@router.post(
    "/email/send-verification",
    response_model=SendEmailVerificationResponse,
    dependencies=[Depends(auth_rate_limiter)],
)
async def send_email_verification(
    current_user: User = Depends(get_current_user),
) -> SendEmailVerificationResponse:
    """Send a 6-digit OTP to verify the authenticated user's email address."""
    if current_user.is_email_verified:
        return SendEmailVerificationResponse(
            message="Email is already verified.",
            already_verified=True,
            delivery_mode="none",
        )

    code = generate_and_store_otp(current_user.id)
    mode = await send_verification_email(current_user.email, current_user.full_name, code)
    settings = get_settings()
    dev_code = code if (mode == "dev" and settings.app_env != "production") else None
    message = (
        "Verification code generated (dev mode)."
        if mode == "dev"
        else f"Verification code sent to {current_user.email}."
    )
    return SendEmailVerificationResponse(
        message=message,
        already_verified=False,
        delivery_mode=mode,
        dev_code=dev_code,
    )


@router.post(
    "/email/verify",
    response_model=UserSummary,
    dependencies=[Depends(auth_rate_limiter)],
)
async def verify_email_code(
    payload: VerifyEmailRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> UserSummary:
    """Verify the 6-digit OTP and mark the authenticated user's email as verified."""
    if current_user.is_email_verified:
        return UserSummary.model_validate(current_user)

    if not verify_otp(current_user.id, payload.code):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid or expired verification code.",
        )

    current_user.is_email_verified = True
    await db.commit()
    await db.refresh(current_user)
    return UserSummary.model_validate(current_user)
