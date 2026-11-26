import uuid

from fastapi import APIRouter, BackgroundTasks, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.dependencies import get_current_user
from app.models.user import User
from app.schemas.sos import (
    SOSActiveListResponse,
    SOSCreateRequest,
    SOSEventResponse,
    SOSLocationResponse,
    SOSLocationUpdateRequest,
)
from app.services.sos_service import SOSService

router = APIRouter(prefix="/sos", tags=["SOS"])


@router.post("", response_model=SOSEventResponse, status_code=status.HTTP_201_CREATED)
async def trigger_sos(
    payload: SOSCreateRequest,
    background_tasks: BackgroundTasks,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> SOSEventResponse:
    """Activate an emergency SOS event and notify accepted guardians."""
    return await SOSService(db).trigger_sos(current_user, payload, background_tasks)


@router.get("/active", response_model=SOSActiveListResponse)
async def get_active_sos(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> SOSActiveListResponse:
    """Get user's own active SOS and active alerts for protected users."""
    my_active, guardian_alerts = await SOSService(db).get_active_overview(current_user)
    return SOSActiveListResponse(
        my_active_sos=my_active,
        guardian_active_alerts=guardian_alerts,
    )


@router.get("/history", response_model=list[SOSEventResponse])
async def get_sos_history(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> list[SOSEventResponse]:
    """List SOS event history for the authenticated user."""
    return await SOSService(db).get_history(current_user)


@router.get("/{sos_id}", response_model=SOSEventResponse)
async def get_sos_detail(
    sos_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> SOSEventResponse:
    """Retrieve a specific SOS event (owner or accepted guardian only)."""
    return await SOSService(db).get_event_for_actor(current_user, sos_id)


@router.post("/{sos_id}/locations", response_model=SOSLocationResponse)
async def post_sos_location(
    sos_id: uuid.UUID,
    payload: SOSLocationUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> SOSLocationResponse:
    """Record a location breadcrumb (used by live fallback and offline sync)."""
    return await SOSService(db).record_location(current_user, sos_id, payload)


@router.post("/{sos_id}/cancel", response_model=SOSEventResponse)
async def cancel_sos(
    sos_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> SOSEventResponse:
    """Cancel an active SOS event."""
    return await SOSService(db).cancel_sos(current_user, sos_id)
