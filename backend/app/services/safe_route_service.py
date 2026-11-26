from sqlalchemy.ext.asyncio import AsyncSession

from app.integrations.routing_client import fetch_walking_routes
from app.repositories.incident_repository import IncidentRepository, haversine_m
from app.schemas.incident import (
    PublicHotspotResponse,
    RouteOption,
    SafeRouteRequest,
    SafeRouteResponse,
)


class SafeRouteService:
    """Compute geospatial risk scores for candidate routes against nearby hotspots."""

    def __init__(self, db: AsyncSession) -> None:
        self.repo = IncidentRepository(db)

    async def recommend_safe_routes(self, payload: SafeRouteRequest) -> SafeRouteResponse:
        center_lat = (payload.origin_lat + payload.dest_lat) / 2
        center_lng = (payload.origin_lng + payload.dest_lng) / 2
        trip_dist = haversine_m(
            payload.origin_lat, payload.origin_lng, payload.dest_lat, payload.dest_lng
        )
        search_radius = max(2500.0, min(trip_dist * 0.8 + 1500.0, 25000.0))

        hotspots = await self.repo.list_nearby_public(
            latitude=center_lat,
            longitude=center_lng,
            radius_m=search_radius,
            limit=200,
        )
        candidates = await fetch_walking_routes(
            payload.origin_lat, payload.origin_lng, payload.dest_lat, payload.dest_lng
        )

        scored_routes: list[RouteOption] = []
        for idx, route in enumerate(candidates):
            nearby_count = 0
            risk_sum = 0.0
            for spot in hotspots:
                min_dist = min(
                    haversine_m(pt[0], pt[1], spot.latitude, spot.longitude)
                    for pt in route.coordinates[:: max(1, len(route.coordinates) // 25)]
                )
                if min_dist <= 350.0:
                    nearby_count += 1
                    weight = 1.0 if spot.moderation_status == "VERIFIED" else 0.6
                    risk_sum += spot.severity * weight

            if len(hotspots) == 0:
                risk_level = "insufficient_data"
            elif risk_sum >= 8.0:
                risk_level = "high"
            elif risk_sum >= 3.0:
                risk_level = "moderate"
            else:
                risk_level = "low"

            scored_routes.append(
                RouteOption(
                    route_index=idx,
                    provider=route.provider,
                    distance_m=round(route.distance_m, 1),
                    duration_s=round(route.duration_s, 1),
                    risk_score=round(risk_sum, 2),
                    risk_level=risk_level,
                    nearby_incidents_count=nearby_count,
                    coordinates=route.coordinates,
                )
            )

        scored_routes.sort(key=lambda r: (r.risk_score, r.duration_s))
        coverage_note = (
            "Limited or no incident reports exist in this area; absence of reports does not "
            "guarantee safety."
            if len(hotspots) == 0
            else f"Scored using {len(hotspots)} anonymized community/verified incident(s) nearby."
        )

        return SafeRouteResponse(
            routes=scored_routes,
            hotspots=[PublicHotspotResponse.model_validate(h) for h in hotspots],
            data_coverage_note=coverage_note,
        )
