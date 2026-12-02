import logging
import uuid
from collections import defaultdict
from typing import Any

from fastapi import WebSocket

logger = logging.getLogger(__name__)


class SOSWebSocketManager:
    """In-memory WebSocket connection hub keyed by SOS event ID."""

    def __init__(self) -> None:
        self._connections: dict[uuid.UUID, list[tuple[WebSocket, bool]]] = defaultdict(list)

    async def connect(
        self, sos_id: uuid.UUID, websocket: WebSocket, can_view_location: bool
    ) -> None:
        await websocket.accept()
        self._connections[sos_id].append((websocket, can_view_location))

    def register_accepted(
        self, sos_id: uuid.UUID, websocket: WebSocket, can_view_location: bool
    ) -> None:
        """Register an already-accepted WebSocket connection."""
        self._connections[sos_id].append((websocket, can_view_location))

    def disconnect(self, sos_id: uuid.UUID, websocket: WebSocket) -> None:
        conns = self._connections.get(sos_id, [])
        self._connections[sos_id] = [pair for pair in conns if pair[0] is not websocket]
        if not self._connections[sos_id]:
            self._connections.pop(sos_id, None)

    async def broadcast(self, sos_id: uuid.UUID, payload: dict[str, Any]) -> None:
        """Broadcast an SOS update to all connected authorized sockets."""
        conns = list(self._connections.get(sos_id, []))
        for ws, can_view_location in conns:
            message = dict(payload)
            if not can_view_location and message.get("type") == "location_update":
                message = {
                    "type": "status_update",
                    "sos_event_id": message.get("sos_event_id"),
                    "battery_level": message.get("battery_level"),
                    "recorded_at": message.get("recorded_at"),
                    "location_restricted": True,
                }
            try:
                await ws.send_json(message)
            except Exception as exc:
                logger.warning("Failed sending WS message for sos=%s: %s", sos_id, exc)
                self.disconnect(sos_id, ws)


sos_ws_manager = SOSWebSocketManager()
