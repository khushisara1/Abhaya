import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.guardian_link import GuardianLink


class GuardianRepository:
    """Data access layer for GuardianLink relationships."""

    def __init__(self, db: AsyncSession) -> None:
        self.db = db

    async def get_by_id(self, link_id: uuid.UUID) -> GuardianLink | None:
        result = await self.db.execute(select(GuardianLink).where(GuardianLink.id == link_id))
        return result.scalar_one_or_none()

    async def get_link(
        self, user_id: uuid.UUID, guardian_user_id: uuid.UUID
    ) -> GuardianLink | None:
        result = await self.db.execute(
            select(GuardianLink).where(
                GuardianLink.user_id == user_id,
                GuardianLink.guardian_user_id == guardian_user_id,
            )
        )
        return result.scalar_one_or_none()

    async def list_for_owner(self, user_id: uuid.UUID) -> list[GuardianLink]:
        result = await self.db.execute(
            select(GuardianLink)
            .where(GuardianLink.user_id == user_id)
            .order_by(GuardianLink.created_at.desc())
        )
        return list(result.scalars().all())

    async def list_for_guardian(self, guardian_user_id: uuid.UUID) -> list[GuardianLink]:
        result = await self.db.execute(
            select(GuardianLink)
            .where(GuardianLink.guardian_user_id == guardian_user_id)
            .order_by(GuardianLink.created_at.desc())
        )
        return list(result.scalars().all())

    async def create(self, link: GuardianLink) -> GuardianLink:
        self.db.add(link)
        await self.db.commit()
        await self.db.refresh(link)
        return link

    async def save(self, link: GuardianLink) -> GuardianLink:
        await self.db.commit()
        await self.db.refresh(link)
        return link

    async def delete(self, link: GuardianLink) -> None:
        await self.db.delete(link)
        await self.db.commit()
