from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.database import get_db
from app.core.security import persist_revoked_refresh_token
from app.middleware.rate_limit import auth_rate_limiter
from app.schemas.auth import (
    AuthResponse,
    LoginRequest,
    RefreshRequest,
    RegisterRequest,
    UserSummary,
)
from app.services.auth_service import AuthService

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
async def logout(
    request: Request,
    response: Response,
    db: AsyncSession = Depends(get_db),
) -> None:
    """Revoke refresh token in DB and clear session cookie."""
    settings = get_settings()
    token = request.cookies.get(REFRESH_COOKIE_NAME)
    if token:
        await persist_revoked_refresh_token(db, token)
    response.delete_cookie(
        key=REFRESH_COOKIE_NAME,
        path=f"{settings.api_v1_prefix}/auth",
        secure=settings.cookie_secure,
        samesite="none" if settings.cookie_secure else "lax",
    )
