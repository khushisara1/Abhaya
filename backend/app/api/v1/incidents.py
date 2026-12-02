import math

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.dependencies import get_current_user
from app.middleware.rate_limit import RateLimiter
from app.models.user import User
from app.repositories.incident_repository import IncidentRepository
from app.schemas.incident import IncidentCreateRequest, PublicHotspotResponse

router = APIRouter(prefix="/incidents", tags=["Incidents & Hotspots"])
incident_rate_limiter = RateLimiter(max_requests=15, window_seconds=60)


@router.post(
    "",
    response_model=PublicHotspotResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(incident_rate_limiter)],
)
async def report_incident(
    payload: IncidentCreateRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> PublicHotspotResponse:
    """Submit a community safety incident report (stored as PENDING for moderation)."""
    report = await IncidentRepository(db).create(
        reporter_id=current_user.id,
        latitude=payload.latitude,
        longitude=payload.longitude,
        category=payload.category,
        severity=payload.severity,
        description=payload.description,
        occurred_at=payload.occurred_at,
    )
    return PublicHotspotResponse.model_validate(report)


@router.get("/nearby", response_model=list[PublicHotspotResponse])
async def get_nearby_hotspots(
    lat: float = Query(ge=-90.0, le=90.0),
    lng: float = Query(ge=-180.0, le=180.0),
    radius_m: float = Query(default=3000.0, ge=100.0, le=25000.0),
    db: AsyncSession = Depends(get_db),
) -> list[PublicHotspotResponse]:
    """Return anonymized geospatial risk hotspots near a coordinate."""
    if not (math.isfinite(lat) and math.isfinite(lng) and math.isfinite(radius_m)):
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Latitude, longitude, and radius must be finite numbers.",
        )
    reports = await IncidentRepository(db).list_nearby_public(
        latitude=lat,
        longitude=lng,
        radius_m=radius_m,
    )
    return [PublicHotspotResponse.model_validate(item) for item in reports]
