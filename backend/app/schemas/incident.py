import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class IncidentCreateRequest(BaseModel):
    latitude: float = Field(ge=-90.0, le=90.0)
    longitude: float = Field(ge=-180.0, le=180.0)
    category: Literal[
        "harassment",
        "poor_lighting",
        "stalking",
        "theft",
        "isolated_area",
        "other",
    ]
    severity: int = Field(ge=1, le=5)
    description: str | None = Field(default=None, max_length=500)
    occurred_at: datetime | None = None


class PublicHotspotResponse(BaseModel):
    """Anonymized geospatial hotspot response (never includes reporter PII)."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    latitude: float
    longitude: float
    category: str
    severity: int
    moderation_status: str
    occurred_at: datetime


class SafeRouteRequest(BaseModel):
    origin_lat: float = Field(ge=-90.0, le=90.0)
    origin_lng: float = Field(ge=-180.0, le=180.0)
    dest_lat: float = Field(ge=-90.0, le=90.0)
    dest_lng: float = Field(ge=-180.0, le=180.0)


class RouteOption(BaseModel):
    route_index: int
    provider: str
    distance_m: float
    duration_s: float
    risk_score: float
    risk_level: Literal["low", "moderate", "high", "insufficient_data"]
    nearby_incidents_count: int
    coordinates: list[list[float]]  # [[lat, lng], ...] for Leaflet


class SafeRouteResponse(BaseModel):
    routes: list[RouteOption]
    hotspots: list[PublicHotspotResponse]
    data_coverage_note: str
