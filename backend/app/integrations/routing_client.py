import logging
from dataclasses import dataclass

import httpx

from app.core.config import get_settings
from app.repositories.incident_repository import haversine_m

logger = logging.getLogger(__name__)


@dataclass
class CandidateRoute:
    provider: str
    distance_m: float
    duration_s: float
    coordinates: list[list[float]]  # [[lat, lng], ...]


async def fetch_walking_routes(
    origin_lat: float,
    origin_lng: float,
    dest_lat: float,
    dest_lng: float,
) -> list[CandidateRoute]:
    """Fetch candidate pedestrian routes from OSRM, with clean fallback on network error."""
    settings = get_settings()
    url = (
        f"{settings.osrm_base_url.rstrip('/')}/route/v1/foot/"
        f"{origin_lng},{origin_lat};{dest_lng},{dest_lat}"
    )
    params = {
        "alternatives": "true",
        "geometries": "geojson",
        "overview": "full",
    }

    try:
        async with httpx.AsyncClient(timeout=5.0) as client:
            resp = await client.get(url, params=params)
            resp.raise_for_status()
            data = resp.json()
            routes = data.get("routes", [])
            parsed: list[CandidateRoute] = []
            for item in routes[:3]:
                coords = item.get("geometry", {}).get("coordinates", [])
                lat_lng = [[float(pt[1]), float(pt[0])] for pt in coords if len(pt) >= 2]
                if len(lat_lng) >= 2:
                    parsed.append(
                        CandidateRoute(
                            provider="osrm",
                            distance_m=float(item.get("distance", 0.0)),
                            duration_s=float(item.get("duration", 0.0)),
                            coordinates=lat_lng,
                        )
                    )
            if parsed:
                return parsed
    except Exception as exc:
        logger.warning("OSRM routing unavailable, using fallback corridor: %s", exc)

    # Graceful fallback corridor if OSRM is unreachable
    dist = haversine_m(origin_lat, origin_lng, dest_lat, dest_lng)
    mid_lat = (origin_lat + dest_lat) / 2
    mid_lng = (origin_lng + dest_lng) / 2
    return [
        CandidateRoute(
            provider="fallback-corridor",
            distance_m=round(dist, 1),
            duration_s=round(dist / 1.3, 1),
            coordinates=[[origin_lat, origin_lng], [mid_lat, mid_lng], [dest_lat, dest_lng]],
        )
    ]
