import uuid

from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.dependencies import get_current_user
from app.models.user import User
from app.schemas.guardian import (
    GuardianInviteRequest,
    GuardianLinkResponse,
    GuardianListResponse,
    GuardianPermissionUpdateRequest,
)
from app.services.guardian_service import GuardianService

router = APIRouter(prefix="/guardians", tags=["Guardians"])


@router.get("", response_model=GuardianListResponse)
async def list_guardians(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> GuardianListResponse:
    """List the user's trusted guardians and users they are protecting."""
    my_guardians, protecting_users = await GuardianService(db).list_links(current_user)
    return GuardianListResponse(
        my_guardians=[GuardianLinkResponse.model_validate(item) for item in my_guardians],
        protecting_users=[GuardianLinkResponse.model_validate(item) for item in protecting_users],
    )


@router.post("/invite", response_model=GuardianLinkResponse, status_code=status.HTTP_201_CREATED)
async def invite_guardian(
    payload: GuardianInviteRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> GuardianLinkResponse:
    """Invite an existing user by email to become a trusted guardian."""
    link = await GuardianService(db).invite(current_user, payload)
    return GuardianLinkResponse.model_validate(link)


@router.patch("/{link_id}/accept", response_model=GuardianLinkResponse)
async def accept_guardian_invite(
    link_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> GuardianLinkResponse:
    """Accept a pending guardian invitation."""
    link = await GuardianService(db).accept(current_user, link_id)
    return GuardianLinkResponse.model_validate(link)


@router.patch("/{link_id}/permissions", response_model=GuardianLinkResponse)
async def update_guardian_permissions(
    link_id: uuid.UUID,
    payload: GuardianPermissionUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> GuardianLinkResponse:
    """Update live-location sharing permission for a guardian link."""
    link = await GuardianService(db).update_permissions(
        current_user, link_id, payload.can_view_live_location
    )
    return GuardianLinkResponse.model_validate(link)


@router.delete("/{link_id}", status_code=status.HTTP_204_NO_CONTENT)
async def remove_guardian(
    link_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> None:
    """Revoke or remove a guardian link."""
    await GuardianService(db).revoke(current_user, link_id)
