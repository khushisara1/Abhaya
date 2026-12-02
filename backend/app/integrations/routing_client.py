import logging
from dataclasses import dataclass

import httpx

from app.core.config import get_settings

logger = logging.getLogger(__name__)


class RoutingProviderUnavailableError(RuntimeError):
    """Raised when the external walking route provider (OSRM) fails or times out."""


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
    """Fetch candidate pedestrian routes from OSRM; raise explicitly if unavailable."""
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
        logger.warning("OSRM routing unavailable: %s", exc)
        raise RoutingProviderUnavailableError(
            "Walking route provider (OSRM) is temporarily unavailable or timed out. "
            "Please try again shortly."
        ) from exc

    raise RoutingProviderUnavailableError(
        "No walkable route was returned by the routing provider for these coordinates."
    )
