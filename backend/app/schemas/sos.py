import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class SOSCreateRequest(BaseModel):
    trigger_type: Literal["MANUAL", "ACOUSTIC", "WHATSAPP"] = "MANUAL"
    latitude: float | None = Field(default=None, ge=-90.0, le=90.0)
    longitude: float | None = Field(default=None, ge=-180.0, le=180.0)
    accuracy_m: float | None = Field(default=None, ge=0.0)
    battery_level: int | None = Field(default=None, ge=0, le=100)
    notes: str | None = Field(default=None, max_length=500)
    event_id: str | None = Field(default=None, max_length=64)


class SOSLocationUpdateRequest(BaseModel):
    latitude: float = Field(ge=-90.0, le=90.0)
    longitude: float = Field(ge=-180.0, le=180.0)
    accuracy_m: float | None = Field(default=None, ge=0.0)
    battery_level: int | None = Field(default=None, ge=0, le=100)
    recorded_at: datetime | None = None
    event_id: str | None = Field(default=None, max_length=64)


class SOSLocationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    sos_event_id: uuid.UUID
    latitude: float
    longitude: float
    accuracy_m: float | None
    battery_level: int | None
    recorded_at: datetime


class SOSUserBrief(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    full_name: str
    email: str
    phone_e164: str | None


class SOSEventResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    user_id: uuid.UUID
    trigger_type: str
    status: str
    battery_level: int | None
    notes: str | None
    started_at: datetime
    resolved_at: datetime | None
    user: SOSUserBrief | None = None
    latest_location: SOSLocationResponse | None = None
    notification_summary: dict[str, object] | None = None


class SOSActiveListResponse(BaseModel):
    my_active_sos: SOSEventResponse | None = None
    guardian_active_alerts: list[SOSEventResponse] = []
