import math
from datetime import UTC, datetime

from geoalchemy2.elements import WKTElement
from sqlalchemy import desc, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.incident import IncidentReport


def haversine_m(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    """Calculate great-circle distance in meters between two WGS84 coordinates."""
    r = 6371000.0
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lng2 - lng1)
    a = math.sin(dphi / 2) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlambda / 2) ** 2
    return 2 * r * math.atan2(math.sqrt(a), math.sqrt(1 - a))


class IncidentRepository:
    """Data access layer for community IncidentReport geospatial queries."""

    def __init__(self, db: AsyncSession) -> None:
        self.db = db

    async def create(
        self,
        reporter_id,
        latitude: float,
        longitude: float,
        category: str,
        severity: int,
        description: str | None,
        occurred_at: datetime | None,
    ) -> IncidentReport:
        point = WKTElement(f"POINT({longitude} {latitude})", srid=4326)
        report = IncidentReport(
            reporter_id=reporter_id,
            location=point,
            latitude=latitude,
            longitude=longitude,
            category=category,
            severity=severity,
            moderation_status="PENDING",
            description=description,
            occurred_at=occurred_at or datetime.now(UTC),
        )
        self.db.add(report)
        await self.db.commit()
        await self.db.refresh(report)
        return report

    async def list_nearby_public(
        self,
        latitude: float,
        longitude: float,
        radius_m: float = 3000.0,
        limit: int = 100,
    ) -> list[IncidentReport]:
        """Return anonymized verified/pending hotspots within radius using PostGIS ST_DWithin."""
        target = func.ST_GeogFromText(f"POINT({longitude} {latitude})")
        result = await self.db.execute(
            select(IncidentReport)
            .where(
                IncidentReport.moderation_status != "REJECTED",
                func.ST_DWithin(IncidentReport.location, target, radius_m),
            )
            .order_by(desc(IncidentReport.occurred_at))
            .limit(limit)
        )
        return list(result.scalars().all())
