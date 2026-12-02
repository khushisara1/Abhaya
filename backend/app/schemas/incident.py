import math
import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator


def _ensure_finite(value: float) -> float:
    if not math.isfinite(value):
        raise ValueError("Coordinate must be a finite number.")
    return value


class IncidentCreateRequest(BaseModel):
    latitude: float = Field(ge=-90.0, le=90.0)
    longitude: float = Field(ge=-180.0, le=180.0)

    @field_validator("latitude", "longitude")
    @classmethod
    def _finite_coords(cls, value: float) -> float:
        return _ensure_finite(value)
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

    @field_validator("origin_lat", "origin_lng", "dest_lat", "dest_lng")
    @classmethod
    def _finite_route_coords(cls, value: float) -> float:
        return _ensure_finite(value)


class RouteOption(BaseModel):
    route_index: int
    provider: str
    distance_m: float
    duration_s: float
    risk_score: float
    risk_level: Literal["low", "moderate", "high", "insufficient_data"]
    nearby_incidents_count: int
    verified_incidents_count: int = 0
    unverified_incidents_count: int = 0
    coordinates: list[list[float]]  # [[lat, lng], ...] for Leaflet


class SafeRouteResponse(BaseModel):
    routes: list[RouteOption]
    hotspots: list[PublicHotspotResponse]
    data_coverage_note: str
