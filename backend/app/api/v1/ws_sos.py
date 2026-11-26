import uuid

import jwt
from fastapi import APIRouter, Depends, Query, WebSocket, WebSocketDisconnect, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.security import decode_token
from app.repositories.sos_repository import SOSRepository
from app.repositories.user_repository import UserRepository
from app.schemas.sos import SOSLocationUpdateRequest
from app.services.sos_service import SOSService
from app.services.sos_ws_manager import sos_ws_manager

router = APIRouter(tags=["SOS WebSocket"])


@router.websocket("/ws/sos/{sos_id}")
async def sos_tracking_websocket(
    websocket: WebSocket,
    sos_id: uuid.UUID,
    token: str = Query(...),
    db: AsyncSession = Depends(get_db),
) -> None:
    """Authenticated WebSocket hub for live SOS location & status updates."""
    try:
        payload = decode_token(token, expected_type="access")
        actor_id = uuid.UUID(str(payload["sub"]))
    except (jwt.PyJWTError, ValueError, KeyError):
        await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
        return

    actor = await UserRepository(db).get_by_id(actor_id)
    if not actor or not actor.is_active:
        await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
        return

    repo = SOSRepository(db)
    event = await repo.get_event_by_id(sos_id)
    if not event:
        await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
        return

    is_owner = event.user_id == actor.id
    can_view_location = is_owner
    if not is_owner:
        link = await repo.get_guardian_link(event.user_id, actor.id)
        if not link:
            await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
            return
        can_view_location = link.can_view_live_location

    await sos_ws_manager.connect(sos_id, websocket, can_view_location)
    try:
        while True:
            raw = await websocket.receive_json()
            if not is_owner:
                continue
            if raw.get("type") == "location_update":
                loc_req = SOSLocationUpdateRequest.model_validate(raw)
                await SOSService(db).record_location(actor, sos_id, loc_req)
    except WebSocketDisconnect:
        sos_ws_manager.disconnect(sos_id, websocket)
    except Exception:
        sos_ws_manager.disconnect(sos_id, websocket)
