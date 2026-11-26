from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.middleware.rate_limit import RateLimiter
from app.schemas.incident import SafeRouteRequest, SafeRouteResponse
from app.services.safe_route_service import SafeRouteService

router = APIRouter(prefix="/routes", tags=["Safe Routes"])
route_rate_limiter = RateLimiter(max_requests=20, window_seconds=60)


@router.post(
    "/safe",
    response_model=SafeRouteResponse,
    dependencies=[Depends(route_rate_limiter)],
)
async def get_safe_routes(
    payload: SafeRouteRequest,
    db: AsyncSession = Depends(get_db),
) -> SafeRouteResponse:
    """Evaluate candidate walking routes against nearby geospatial risk hotspots."""
    return await SafeRouteService(db).recommend_safe_routes(payload)
