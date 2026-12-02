import asyncio
import uuid

import jwt
from fastapi import APIRouter, Depends, WebSocket, WebSocketDisconnect, status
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
    db: AsyncSession = Depends(get_db),
) -> None:
    """Authenticated WebSocket hub using first-frame auth (no tokens in URL query strings)."""
    await websocket.accept()
    try:
        auth_frame = await asyncio.wait_for(websocket.receive_json(), timeout=5.0)
        if not isinstance(auth_frame, dict) or auth_frame.get("type") != "auth":
            await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
            return
        token = str(auth_frame.get("token", "")).strip()
        if not token:
            await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
            return
        payload = decode_token(token, expected_type="access")
        actor_id = uuid.UUID(str(payload["sub"]))
    except (TimeoutError, jwt.PyJWTError, ValueError, KeyError, WebSocketDisconnect):
        try:
            await websocket.close(code=status.WS_1008_POLICY_VIOLATION)
        except Exception:
            pass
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

    sos_ws_manager.register_accepted(sos_id, websocket, can_view_location)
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
