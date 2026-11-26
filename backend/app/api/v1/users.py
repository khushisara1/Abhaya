from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.dependencies import get_current_user, require_roles
from app.models.user import User
from app.repositories.user_repository import UserRepository
from app.schemas.auth import UserSummary
from app.schemas.user import UserUpdateRequest

router = APIRouter(prefix="/users", tags=["Users"])


@router.get("/me", response_model=UserSummary)
async def get_my_profile(current_user: User = Depends(get_current_user)) -> UserSummary:
    """Return the authenticated user's profile."""
    return UserSummary.model_validate(current_user)


@router.patch("/me", response_model=UserSummary)
async def update_my_profile(
    payload: UserUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> UserSummary:
    """Update allowed profile fields for the authenticated user."""
    repo = UserRepository(db)
    if payload.full_name is not None:
        current_user.full_name = payload.full_name.strip()
    if payload.phone_e164 is not None and payload.phone_e164 != current_user.phone_e164:
        existing = await repo.get_by_phone(payload.phone_e164)
        if existing and existing.id != current_user.id:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Phone number is already registered",
            )
        current_user.phone_e164 = payload.phone_e164
    if payload.preferred_lang is not None:
        current_user.preferred_lang = payload.preferred_lang

    updated = await repo.save(current_user)
    return UserSummary.model_validate(updated)


@router.delete("/me", status_code=status.HTTP_204_NO_CONTENT)
async def delete_my_account(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> None:
    """Permanently delete the authenticated user's account and guardian links."""
    await UserRepository(db).delete(current_user)


@router.get("/admin-check", dependencies=[Depends(require_roles("admin"))])
async def admin_role_check(current_user: User = Depends(get_current_user)) -> dict[str, str]:
    """Verify RBAC enforcement for administrative endpoints."""
    return {"status": "authorized", "role": current_user.role}
