import uuid

from fastapi import HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.guardian_link import GuardianLink
from app.models.user import User
from app.repositories.guardian_repository import GuardianRepository
from app.repositories.user_repository import UserRepository
from app.schemas.guardian import GuardianInviteRequest


class GuardianService:
    """Business logic for guardian invitations, acceptance, permissions, and revocation."""

    def __init__(self, db: AsyncSession) -> None:
        self.guardian_repo = GuardianRepository(db)
        self.user_repo = UserRepository(db)

    async def list_links(self, current_user: User) -> tuple[list[GuardianLink], list[GuardianLink]]:
        my_guardians = await self.guardian_repo.list_for_owner(current_user.id)
        protecting_users = await self.guardian_repo.list_for_guardian(current_user.id)
        return my_guardians, protecting_users

    async def invite(self, current_user: User, payload: GuardianInviteRequest) -> GuardianLink:
        target = await self.user_repo.get_by_email(payload.guardian_email.lower())
        if not target or not target.is_active:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="No active user found with that guardian email",
            )
        if target.id == current_user.id:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="You cannot add yourself as a guardian",
            )

        existing = await self.guardian_repo.get_link(current_user.id, target.id)
        if existing:
            if existing.status == "REVOKED":
                existing.status = "PENDING"
                existing.can_view_live_location = payload.can_view_live_location
                return await self.guardian_repo.save(existing)
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Guardian link already exists",
            )

        link = GuardianLink(
            user_id=current_user.id,
            guardian_user_id=target.id,
            status="PENDING",
            can_view_live_location=payload.can_view_live_location,
        )
        return await self.guardian_repo.create(link)

    async def accept(self, current_user: User, link_id: uuid.UUID) -> GuardianLink:
        link = await self._get_or_404(link_id)
        if link.guardian_user_id != current_user.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only the invited guardian can accept this invitation",
            )
        if link.status != "PENDING":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Cannot accept invitation in {link.status} state",
            )
        link.status = "ACCEPTED"
        return await self.guardian_repo.save(link)

    async def update_permissions(
        self, current_user: User, link_id: uuid.UUID, can_view_live_location: bool
    ) -> GuardianLink:
        link = await self._get_or_404(link_id)
        if link.user_id != current_user.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only the protected user can update guardian permissions",
            )
        link.can_view_live_location = can_view_live_location
        return await self.guardian_repo.save(link)

    async def revoke(self, current_user: User, link_id: uuid.UUID) -> None:
        link = await self._get_or_404(link_id)
        if link.user_id != current_user.id and link.guardian_user_id != current_user.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Not authorized to remove this guardian link",
            )
        await self.guardian_repo.delete(link)

    async def _get_or_404(self, link_id: uuid.UUID) -> GuardianLink:
        link = await self.guardian_repo.get_by_id(link_id)
        if not link:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Guardian link not found",
            )
        return link
