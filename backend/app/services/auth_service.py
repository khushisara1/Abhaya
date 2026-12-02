import uuid

import jwt
from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import (
    create_access_token,
    create_refresh_token,
    decode_token,
    hash_password,
    is_jti_revoked,
    persist_revoked_refresh_token,
    verify_password,
)
from app.models.user import User
from app.repositories.user_repository import UserRepository
from app.schemas.auth import LoginRequest, RegisterRequest


class AuthService:
    """Business logic for user registration, authentication, and token rotation."""

    def __init__(self, db: AsyncSession) -> None:
        self.db = db
        self.repo = UserRepository(db)

    async def register(self, payload: RegisterRequest) -> tuple[User, str, str]:
        normalized_email = payload.email.lower()
        if await self.repo.get_by_email(normalized_email):
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="An account with this email already exists",
            )
        if payload.phone_e164 and await self.repo.get_by_phone(payload.phone_e164):
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="An account with this phone number already exists",
            )

        user = User(
            full_name=payload.full_name.strip(),
            email=normalized_email,
            phone_e164=payload.phone_e164,
            password_hash=hash_password(payload.password),
            role="user",
            preferred_lang=payload.preferred_lang,
            is_active=True,
        )
        created = await self.repo.create(user)
        access_token = create_access_token(str(created.id), created.role)
        refresh_token = create_refresh_token(str(created.id))
        return created, access_token, refresh_token

    async def login(self, payload: LoginRequest) -> tuple[User, str, str]:
        user = await self.repo.get_by_email(payload.email.lower())
        if not user or not verify_password(payload.password, user.password_hash):
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid email or password",
            )
        if not user.is_active:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Account is deactivated",
            )
        access_token = create_access_token(str(user.id), user.role)
        refresh_token = create_refresh_token(str(user.id))
        return user, access_token, refresh_token

    async def refresh(self, refresh_token: str) -> tuple[User, str, str]:
        try:
            payload = decode_token(refresh_token, expected_type="refresh")
            user_id = uuid.UUID(str(payload["sub"]))
            jti = payload.get("jti")
            if jti and await is_jti_revoked(self.db, str(jti)):
                raise jwt.InvalidTokenError("Token has been revoked")
        except (jwt.PyJWTError, ValueError, KeyError) as exc:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Invalid or expired refresh token",
            ) from exc

        user = await self.repo.get_by_id(user_id)
        if not user or not user.is_active:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="User account is inactive or not found",
            )

        await persist_revoked_refresh_token(self.db, refresh_token)
        new_access = create_access_token(str(user.id), user.role)
        new_refresh = create_refresh_token(str(user.id))
        return user, new_access, new_refresh
