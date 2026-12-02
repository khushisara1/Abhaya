import uuid
from datetime import UTC, datetime

from fastapi import BackgroundTasks, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.models.sos import SOSEvent, SOSLocation
from app.models.user import User
from app.repositories.sos_repository import SOSRepository
from app.schemas.sos import (
    SOSCreateRequest,
    SOSEventResponse,
    SOSLocationResponse,
    SOSLocationUpdateRequest,
    SOSUserBrief,
)
from app.services.notification_service import GuardianAlertTarget, notification_service
from app.services.sos_ws_manager import sos_ws_manager

_PROCESSED_CREATE_EVENT_IDS: dict[tuple[uuid.UUID, str], uuid.UUID] = {}
_PROCESSED_LOC_EVENT_IDS: dict[tuple[uuid.UUID, uuid.UUID, str], SOSLocationResponse] = {}


def clear_sos_idempotency_cache() -> None:
    """Clear in-memory SOS event_id deduplication caches (used in tests)."""
    _PROCESSED_CREATE_EVENT_IDS.clear()
    _PROCESSED_LOC_EVENT_IDS.clear()


class SOSService:
    """Business logic for SOS activation, tracking, authorization, and cancellation."""

    def __init__(self, db: AsyncSession) -> None:
        self.repo = SOSRepository(db)

    async def trigger_sos(
        self,
        current_user: User,
        payload: SOSCreateRequest,
        background_tasks: BackgroundTasks | None = None,
    ) -> SOSEventResponse:
        if payload.event_id:
            cached_sos_id = _PROCESSED_CREATE_EVENT_IDS.get((current_user.id, payload.event_id))
            if cached_sos_id:
                existing_by_evt = await self.repo.get_event_by_id(cached_sos_id)
                if existing_by_evt:
                    latest = await self.repo.get_latest_location(existing_by_evt.id)
                    return self._to_event_response(
                        existing_by_evt,
                        latest,
                        notification_summary={"total_guardians": 0, "deduplicated": True},
                    )

        existing = await self.repo.get_active_for_user(current_user.id)
        if existing:
            latest = await self.repo.get_latest_location(existing.id)
            if payload.event_id:
                _PROCESSED_CREATE_EVENT_IDS[(current_user.id, payload.event_id)] = existing.id
            return self._to_event_response(existing, latest)

        event = SOSEvent(
            user_id=current_user.id,
            trigger_type=payload.trigger_type,
            status="ACTIVE",
            battery_level=payload.battery_level,
            notes=payload.notes,
        )
        created = await self.repo.create_event(event)

        latest_loc: SOSLocation | None = None
        if payload.latitude is not None and payload.longitude is not None:
            latest_loc = await self.repo.add_location(
                sos_event_id=created.id,
                latitude=payload.latitude,
                longitude=payload.longitude,
                accuracy_m=payload.accuracy_m,
                battery_level=payload.battery_level,
            )

        guardian_links = await self.repo.list_accepted_guardians(current_user.id)
        targets = [
            GuardianAlertTarget(
                guardian_user_id=link.guardian_user_id,
                guardian_email=link.guardian_user.email,
                guardian_phone=link.guardian_user.phone_e164,
                can_view_live_location=link.can_view_live_location,
            )
            for link in guardian_links
            if link.guardian_user is not None
        ]
        notification_summary: dict[str, object] | None = None
        if not targets:
            notification_summary = notification_service.summarize_results(0, [])
        else:
            settings = get_settings()
            if background_tasks is not None and settings.whatsapp_access_token:
                background_tasks.add_task(
                    notification_service.dispatch_sos_alerts,
                    created.id,
                    current_user.full_name,
                    targets,
                    created.trigger_type,
                )
                notification_summary = {
                    "total_guardians": len(targets),
                    "status": "queued",
                }
            else:
                records = await notification_service.dispatch_sos_alerts(
                    created.id,
                    current_user.full_name,
                    targets,
                    created.trigger_type,
                )
                notification_summary = notification_service.summarize_results(
                    len(targets), records
                )

        if payload.event_id:
            _PROCESSED_CREATE_EVENT_IDS[(current_user.id, payload.event_id)] = created.id

        return self._to_event_response(
            created, latest_loc, notification_summary=notification_summary
        )

    async def get_active_overview(
        self, current_user: User
    ) -> tuple[SOSEventResponse | None, list[SOSEventResponse]]:
        my_active = await self.repo.get_active_for_user(current_user.id)
        my_resp: SOSEventResponse | None = None
        if my_active:
            latest = await self.repo.get_latest_location(my_active.id)
            my_resp = self._to_event_response(my_active, latest)

        guardian_rows = await self.repo.list_active_for_guardian(current_user.id)
        guardian_alerts: list[SOSEventResponse] = []
        for event, can_view_loc in guardian_rows:
            latest = await self.repo.get_latest_location(event.id) if can_view_loc else None
            guardian_alerts.append(self._to_event_response(event, latest))
        return my_resp, guardian_alerts

    async def get_history(self, current_user: User) -> list[SOSEventResponse]:
        events = await self.repo.list_history_for_user(current_user.id)
        responses: list[SOSEventResponse] = []
        for event in events:
            latest = await self.repo.get_latest_location(event.id)
            responses.append(self._to_event_response(event, latest))
        return responses

    async def get_event_for_actor(
        self, current_user: User, sos_id: uuid.UUID
    ) -> SOSEventResponse:
        event, can_view_location = await self._authorize_viewer(current_user, sos_id)
        latest = await self.repo.get_latest_location(event.id) if can_view_location else None
        return self._to_event_response(event, latest)

    async def record_location(
        self,
        current_user: User,
        sos_id: uuid.UUID,
        payload: SOSLocationUpdateRequest,
    ) -> SOSLocationResponse:
        event = await self._get_or_404(sos_id)
        if event.user_id != current_user.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only the SOS owner can publish location updates",
            )
        if event.status != "ACTIVE":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Cannot update location on an inactive SOS event",
            )

        if payload.event_id:
            cached_loc = _PROCESSED_LOC_EVENT_IDS.get((current_user.id, sos_id, payload.event_id))
            if cached_loc is not None:
                return cached_loc

        if payload.battery_level is not None:
            event.battery_level = payload.battery_level
            await self.repo.save_event(event)

        loc = await self.repo.add_location(
            sos_event_id=event.id,
            latitude=payload.latitude,
            longitude=payload.longitude,
            accuracy_m=payload.accuracy_m,
            battery_level=payload.battery_level,
            recorded_at=payload.recorded_at,
        )
        await sos_ws_manager.broadcast(
            event.id,
            {
                "type": "location_update",
                "sos_event_id": str(event.id),
                "latitude": loc.latitude,
                "longitude": loc.longitude,
                "accuracy_m": loc.accuracy_m,
                "battery_level": loc.battery_level,
                "recorded_at": loc.recorded_at.isoformat(),
            },
        )
        loc_resp = SOSLocationResponse.model_validate(loc)
        if payload.event_id:
            _PROCESSED_LOC_EVENT_IDS[(current_user.id, sos_id, payload.event_id)] = loc_resp
        return loc_resp

    async def cancel_sos(self, current_user: User, sos_id: uuid.UUID) -> SOSEventResponse:
        event = await self._get_or_404(sos_id)
        if event.user_id != current_user.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Only the SOS owner can cancel this SOS event",
            )
        if event.status != "ACTIVE":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"SOS event is already {event.status}",
            )

        event.status = "CANCELLED"
        event.resolved_at = datetime.now(UTC)
        updated = await self.repo.save_event(event)
        await sos_ws_manager.broadcast(
            updated.id,
            {
                "type": "sos_cancelled",
                "sos_event_id": str(updated.id),
                "status": updated.status,
                "resolved_at": updated.resolved_at.isoformat() if updated.resolved_at else None,
            },
        )
        latest = await self.repo.get_latest_location(updated.id)
        return self._to_event_response(updated, latest)

    async def _authorize_viewer(
        self, current_user: User, sos_id: uuid.UUID
    ) -> tuple[SOSEvent, bool]:
        event = await self._get_or_404(sos_id)
        if event.user_id == current_user.id:
            return event, True
        link = await self.repo.get_guardian_link(event.user_id, current_user.id)
        if not link:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Not authorized to view this SOS event",
            )
        return event, link.can_view_live_location

    async def _get_or_404(self, sos_id: uuid.UUID) -> SOSEvent:
        event = await self.repo.get_event_by_id(sos_id)
        if not event:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="SOS event not found",
            )
        return event

    @staticmethod
    def _to_event_response(
        event: SOSEvent,
        latest_loc: SOSLocation | None,
        notification_summary: dict[str, object] | None = None,
    ) -> SOSEventResponse:
        return SOSEventResponse(
            id=event.id,
            user_id=event.user_id,
            trigger_type=event.trigger_type,
            status=event.status,
            battery_level=event.battery_level,
            notes=event.notes,
            started_at=event.started_at,
            resolved_at=event.resolved_at,
            user=SOSUserBrief.model_validate(event.user) if event.user else None,
            latest_location=(
                SOSLocationResponse.model_validate(latest_loc) if latest_loc else None
            ),
            notification_summary=notification_summary,
        )
