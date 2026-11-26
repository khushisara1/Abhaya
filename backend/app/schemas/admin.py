import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict


class AdminOverviewMetrics(BaseModel):
    """Aggregated non-PII platform metrics for authorized dashboards."""

    total_users: int
    active_sos_count: int
    pending_incidents_count: int
    verified_incidents_count: int


class AdminIncidentItem(BaseModel):
    """Incident item for moderation (never exposes reporter_id PII)."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    latitude: float
    longitude: float
    category: str
    severity: int
    moderation_status: str
    description: str | None
    occurred_at: datetime


class IncidentModerationRequest(BaseModel):
    moderation_status: Literal["VERIFIED", "REJECTED"]


class AuditLogResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    actor_id: uuid.UUID | None
    action: str
    target_type: str
    target_id: str
    metadata_json: dict[str, object]
    created_at: datetime


class CorpusDocumentMeta(BaseModel):
    source_id: str
    title: str
    section: str
    jurisdiction: str
    language: str
