import uuid
from datetime import UTC, datetime

from geoalchemy2.elements import WKTElement
from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.guardian_link import GuardianLink
from app.models.sos import SOSEvent, SOSLocation


class SOSRepository:
    """Data access layer for SOSEvent and SOSLocation entities."""

    def __init__(self, db: AsyncSession) -> None:
        self.db = db

    async def get_event_by_id(self, sos_id: uuid.UUID) -> SOSEvent | None:
        result = await self.db.execute(select(SOSEvent).where(SOSEvent.id == sos_id))
        return result.scalar_one_or_none()

    async def get_active_for_user(self, user_id: uuid.UUID) -> SOSEvent | None:
        result = await self.db.execute(
            select(SOSEvent)
            .where(SOSEvent.user_id == user_id, SOSEvent.status == "ACTIVE")
            .order_by(desc(SOSEvent.started_at))
        )
        return result.scalar_one_or_none()

    async def list_history_for_user(self, user_id: uuid.UUID, limit: int = 25) -> list[SOSEvent]:
        result = await self.db.execute(
            select(SOSEvent)
            .where(SOSEvent.user_id == user_id)
            .order_by(desc(SOSEvent.started_at))
            .limit(limit)
        )
        return list(result.scalars().all())

    async def list_active_for_guardian(
        self, guardian_user_id: uuid.UUID
    ) -> list[tuple[SOSEvent, bool]]:
        """Return active SOS events for users who accepted this guardian."""
        result = await self.db.execute(
            select(SOSEvent, GuardianLink.can_view_live_location)
            .join(GuardianLink, GuardianLink.user_id == SOSEvent.user_id)
            .where(
                GuardianLink.guardian_user_id == guardian_user_id,
                GuardianLink.status == "ACCEPTED",
                SOSEvent.status == "ACTIVE",
            )
            .order_by(desc(SOSEvent.started_at))
        )
        return [(row[0], bool(row[1])) for row in result.all()]

    async def list_accepted_guardians(self, user_id: uuid.UUID) -> list[GuardianLink]:
        result = await self.db.execute(
            select(GuardianLink).where(
                GuardianLink.user_id == user_id,
                GuardianLink.status == "ACCEPTED",
            )
        )
        return list(result.scalars().all())

    async def get_guardian_link(
        self, user_id: uuid.UUID, guardian_user_id: uuid.UUID
    ) -> GuardianLink | None:
        result = await self.db.execute(
            select(GuardianLink).where(
                GuardianLink.user_id == user_id,
                GuardianLink.guardian_user_id == guardian_user_id,
                GuardianLink.status == "ACCEPTED",
            )
        )
        return result.scalar_one_or_none()

    async def create_event(self, event: SOSEvent) -> SOSEvent:
        self.db.add(event)
        await self.db.commit()
        await self.db.refresh(event)
        return event

    async def save_event(self, event: SOSEvent) -> SOSEvent:
        await self.db.commit()
        await self.db.refresh(event)
        return event

    async def add_location(
        self,
        sos_event_id: uuid.UUID,
        latitude: float,
        longitude: float,
        accuracy_m: float | None = None,
        battery_level: int | None = None,
        recorded_at: datetime | None = None,
    ) -> SOSLocation:
        point = WKTElement(f"POINT({longitude} {latitude})", srid=4326)
        loc = SOSLocation(
            sos_event_id=sos_event_id,
            point=point,
            latitude=latitude,
            longitude=longitude,
            accuracy_m=accuracy_m,
            battery_level=battery_level,
            recorded_at=recorded_at or datetime.now(UTC),
        )
        self.db.add(loc)
        await self.db.commit()
        await self.db.refresh(loc)
        return loc

    async def get_latest_location(self, sos_event_id: uuid.UUID) -> SOSLocation | None:
        result = await self.db.execute(
            select(SOSLocation)
            .where(SOSLocation.sos_event_id == sos_event_id)
            .order_by(desc(SOSLocation.recorded_at))
            .limit(1)
        )
        return result.scalar_one_or_none()
