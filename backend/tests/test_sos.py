import uuid
from collections.abc import AsyncGenerator
from datetime import UTC, datetime

from fastapi.testclient import TestClient
from httpx import ASGITransport, AsyncClient
from pytest import MonkeyPatch
from starlette.websockets import WebSocketDisconnect

from app.core.database import get_db
from app.main import app
from app.middleware.rate_limit import auth_rate_limiter
from app.models.guardian_link import GuardianLink
from app.models.sos import SOSEvent, SOSLocation
from app.models.user import User
from app.services.notification_service import (
    GuardianAlertTarget,
    NotificationService,
    notification_service,
)
from app.services.sos_service import clear_sos_idempotency_cache


class _FakeResult:
    def __init__(self, items: list[object]) -> None:
        self._items = items

    def scalar_one_or_none(self) -> object | None:
        return self._items[0] if self._items else None

    def scalars(self) -> "_FakeResult":
        return self

    def all(self) -> list[object]:
        return self._items


class InMemorySOSSession:
    """Async session double supporting Users, GuardianLinks, SOSEvents, and SOSLocations."""

    def __init__(self) -> None:
        self.users: dict[uuid.UUID, User] = {}
        self.links: dict[uuid.UUID, GuardianLink] = {}
        self.events: dict[uuid.UUID, SOSEvent] = {}
        self.locations: list[SOSLocation] = []
        self._loc_seq = 1

    def add(self, obj: object) -> None:
        now = datetime.now(UTC)
        if isinstance(obj, User):
            obj.id = obj.id or uuid.uuid4()
            obj.created_at = obj.created_at or now
            obj.updated_at = obj.updated_at or now
            self.users[obj.id] = obj
        elif isinstance(obj, GuardianLink):
            obj.id = obj.id or uuid.uuid4()
            obj.created_at = obj.created_at or now
            obj.user = self.users.get(obj.user_id)  # type: ignore[assignment]
            obj.guardian_user = self.users.get(obj.guardian_user_id)  # type: ignore[assignment]
            self.links[obj.id] = obj
        elif isinstance(obj, SOSEvent):
            obj.id = obj.id or uuid.uuid4()
            obj.started_at = obj.started_at or now
            obj.user = self.users.get(obj.user_id)  # type: ignore[assignment]
            self.events[obj.id] = obj
        elif isinstance(obj, SOSLocation):
            obj.id = self._loc_seq
            self._loc_seq += 1
            obj.recorded_at = obj.recorded_at or now
            self.locations.append(obj)

    async def commit(self) -> None:
        return None

    async def refresh(self, obj: object) -> None:
        if isinstance(obj, GuardianLink):
            obj.user = self.users.get(obj.user_id)  # type: ignore[assignment]
            obj.guardian_user = self.users.get(obj.guardian_user_id)  # type: ignore[assignment]
        elif isinstance(obj, SOSEvent):
            obj.user = self.users.get(obj.user_id)  # type: ignore[assignment]

    async def execute(self, stmt: object) -> _FakeResult:
        sql = str(stmt)
        params = stmt.compile().params  # type: ignore[attr-defined]
        vals = list(params.values())

        if "FROM users" in sql:
            if "users.id =" in sql:
                u = self.users.get(vals[0])
                return _FakeResult([u] if u else [])
            if "users.email =" in sql:
                return _FakeResult([u for u in self.users.values() if u.email == vals[0]])
        if "FROM sos_events JOIN guardian_links" in sql:
            guardian_id = vals[0]
            rows = []
            for ev in self.events.values():
                if ev.status != "ACTIVE":
                    continue
                for lk in self.links.values():
                    if (
                        lk.user_id == ev.user_id
                        and lk.guardian_user_id == guardian_id
                        and lk.status == "ACCEPTED"
                    ):
                        rows.append((ev, lk.can_view_live_location))
            return _FakeResult(rows)
        if "FROM guardian_links" in sql:
            if "guardian_links.id =" in sql:
                lk = self.links.get(vals[0])
                return _FakeResult([lk] if lk else [])
            if "guardian_links.user_id =" in sql and "guardian_links.guardian_user_id =" in sql:
                return _FakeResult(
                    [
                        lk
                        for lk in self.links.values()
                        if lk.user_id == vals[0]
                        and lk.guardian_user_id == vals[1]
                        and ("ACCEPTED" not in sql or lk.status == "ACCEPTED")
                    ]
                )
            if "guardian_links.user_id =" in sql:
                return _FakeResult(
                    [
                        lk
                        for lk in self.links.values()
                        if lk.user_id == vals[0]
                        and ("ACCEPTED" not in sql or lk.status == "ACCEPTED")
                    ]
                )
        if "FROM sos_events" in sql:
            if "sos_events.id =" in sql:
                ev = self.events.get(vals[0])
                return _FakeResult([ev] if ev else [])
            if "sos_events.user_id =" in sql and "sos_events.status =" in sql:
                return _FakeResult(
                    [
                        ev
                        for ev in self.events.values()
                        if ev.user_id == vals[0] and ev.status == "ACTIVE"
                    ]
                )
            if "sos_events.user_id =" in sql:
                return _FakeResult([ev for ev in self.events.values() if ev.user_id == vals[0]])
        if "FROM sos_locations" in sql:
            locs = [loc for loc in self.locations if loc.sos_event_id == vals[0]]
            locs.sort(key=lambda x: x.recorded_at, reverse=True)
            return _FakeResult(locs[:1])
        return _FakeResult([])


def _setup_sos_db() -> InMemorySOSSession:
    session = InMemorySOSSession()

    async def _override() -> AsyncGenerator[InMemorySOSSession, None]:
        yield session

    app.dependency_overrides[get_db] = _override
    auth_rate_limiter.reset()
    notification_service.reset()
    clear_sos_idempotency_cache()
    return session


async def test_sos_lifecycle_guardian_access_and_cancellation() -> None:
    _setup_sos_db()
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            u1 = await client.post(
                "/api/v1/auth/register",
                json={
                    "full_name": "Ananya",
                    "email": "ananya.sos@example.com",
                    "password": "StrongPassword123!",
                },
            )
            u2 = await client.post(
                "/api/v1/auth/register",
                json={
                    "full_name": "Rajesh",
                    "email": "rajesh.sos@example.com",
                    "password": "StrongPassword123!",
                },
            )
            u3 = await client.post(
                "/api/v1/auth/register",
                json={
                    "full_name": "Stranger",
                    "email": "stranger@example.com",
                    "password": "StrongPassword123!",
                },
            )
            t1 = u1.json()["access_token"]
            t2 = u2.json()["access_token"]
            t3 = u3.json()["access_token"]

            inv = await client.post(
                "/api/v1/guardians/invite",
                headers={"Authorization": f"Bearer {t1}"},
                json={"guardian_email": "rajesh.sos@example.com", "can_view_live_location": True},
            )
            link_id = inv.json()["id"]
            await client.patch(
                f"/api/v1/guardians/{link_id}/accept",
                headers={"Authorization": f"Bearer {t2}"},
            )

            sos = await client.post(
                "/api/v1/sos",
                headers={"Authorization": f"Bearer {t1}"},
                json={
                    "trigger_type": "MANUAL",
                    "latitude": 28.6139,
                    "longitude": 77.2090,
                    "accuracy_m": 12.5,
                    "battery_level": 42,
                    "notes": "Walking home late",
                },
            )
            assert sos.status_code == 201
            sos_id = sos.json()["id"]
            assert sos.json()["status"] == "ACTIVE"
            assert sos.json()["latest_location"]["latitude"] == 28.6139
            assert len(notification_service.dispatched_records) == 1

            # Stranger cannot view SOS
            stranger_res = await client.get(
                f"/api/v1/sos/{sos_id}",
                headers={"Authorization": f"Bearer {t3}"},
            )
            assert stranger_res.status_code == 403

            # Accepted guardian sees alert in /active
            g_active = await client.get(
                "/api/v1/sos/active",
                headers={"Authorization": f"Bearer {t2}"},
            )
            assert g_active.status_code == 200
            alerts = g_active.json()["guardian_active_alerts"]
            assert len(alerts) == 1
            assert alerts[0]["id"] == sos_id

            # Owner posts location update
            loc_res = await client.post(
                f"/api/v1/sos/{sos_id}/locations",
                headers={"Authorization": f"Bearer {t1}"},
                json={"latitude": 28.6145, "longitude": 77.2095, "battery_level": 40},
            )
            assert loc_res.status_code == 200
            assert loc_res.json()["latitude"] == 28.6145

            # Guardian cannot cancel owner's SOS
            g_cancel = await client.post(
                f"/api/v1/sos/{sos_id}/cancel",
                headers={"Authorization": f"Bearer {t2}"},
            )
            assert g_cancel.status_code == 403

            # Owner cancels SOS
            cancel = await client.post(
                f"/api/v1/sos/{sos_id}/cancel",
                headers={"Authorization": f"Bearer {t1}"},
            )
            assert cancel.status_code == 200
            assert cancel.json()["status"] == "CANCELLED"

            # History includes cancelled SOS
            history = await client.get(
                "/api/v1/sos/history",
                headers={"Authorization": f"Bearer {t1}"},
            )
            assert history.status_code == 200
            assert len(history.json()) == 1
    finally:
        app.dependency_overrides.clear()


async def test_notification_service_states_idempotency_and_missing_location(
    monkeypatch: MonkeyPatch,
) -> None:
    import app.services.notification_service as notif_mod

    # 1) Unconfigured provider never reports sent/dispatched for WhatsApp
    async def _unconfigured(to_e164: str, body: str) -> dict[str, object]:
        return {"status": "unconfigured", "sent": False}

    monkeypatch.setattr(notif_mod, "send_whatsapp_text", _unconfigured)
    svc = NotificationService(max_retries=3)
    target = GuardianAlertTarget(
        guardian_user_id=uuid.uuid4(),
        guardian_email="guardian@example.com",
        guardian_phone="+919876543210",
        can_view_live_location=True,
    )
    sos_id = uuid.uuid4()
    res_unconf = await svc.dispatch_sos_alerts(sos_id, "Ananya", [target], "MANUAL")
    assert res_unconf[0]["whatsapp_status"] == "unconfigured"
    assert res_unconf[0]["sent"] is False
    assert res_unconf[0]["status"] == "unconfigured"
    assert res_unconf[0]["attempts"] == 1

    # 2) Failed provider retries up to max_retries then reports failed
    fail_calls = 0

    async def _always_fail(to_e164: str, body: str) -> dict[str, object]:
        nonlocal fail_calls
        fail_calls += 1
        return {"status": "failed", "sent": False, "error": "timeout"}

    monkeypatch.setattr(notif_mod, "send_whatsapp_text", _always_fail)
    res_fail = await svc.dispatch_sos_alerts(uuid.uuid4(), "Ananya", [target], "MANUAL")
    assert fail_calls == 3
    assert res_fail[0]["whatsapp_status"] == "failed"
    assert res_fail[0]["sent"] is False
    assert res_fail[0]["attempts"] == 3

    # 3) Transient failure then success + idempotency key prevents duplicate sends
    send_calls = 0

    async def _fail_once_then_send(to_e164: str, body: str) -> dict[str, object]:
        nonlocal send_calls
        send_calls += 1
        if send_calls == 1:
            return {"status": "failed", "sent": False, "error": "502"}
        return {"status": "sent", "sent": True}

    monkeypatch.setattr(notif_mod, "send_whatsapp_text", _fail_once_then_send)
    idem_sos_id = uuid.uuid4()
    first = await svc.dispatch_sos_alerts(idem_sos_id, "Ananya", [target], "MANUAL")
    assert first[0]["whatsapp_status"] == "sent"
    assert first[0]["sent"] is True
    assert first[0]["attempts"] == 2
    assert send_calls == 2

    second = await svc.dispatch_sos_alerts(idem_sos_id, "Ananya", [target], "MANUAL")
    assert second[0]["whatsapp_status"] == "sent"
    assert second[0]["idempotent_skip"] is True
    assert send_calls == 2  # No duplicate send!

    # 4) SOS trigger without GPS coordinates (permission denied / unavailable) succeeds cleanly
    _setup_sos_db()
    notification_service.reset()
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            reg = await client.post(
                "/api/v1/auth/register",
                json={
                    "full_name": "No GPS User",
                    "email": "nogps@example.com",
                    "password": "StrongPassword123!",
                },
            )
            token = reg.json()["access_token"]
            sos = await client.post(
                "/api/v1/sos",
                headers={"Authorization": f"Bearer {token}"},
                json={"trigger_type": "MANUAL", "latitude": None, "longitude": None},
            )
            assert sos.status_code == 201
            body = sos.json()
            assert body["latest_location"] is None
            assert body["notification_summary"]["total_guardians"] == 0
    finally:
        app.dependency_overrides.clear()


def test_sos_websocket_updates_and_unauthorized_guardian_rejection() -> None:
    _setup_sos_db()
    try:
        with TestClient(app) as client:
            u1 = client.post(
                "/api/v1/auth/register",
                json={
                    "full_name": "Protected",
                    "email": "ws_owner@example.com",
                    "password": "StrongPassword123!",
                },
            )
            u2 = client.post(
                "/api/v1/auth/register",
                json={
                    "full_name": "Guardian",
                    "email": "ws_guardian@example.com",
                    "password": "StrongPassword123!",
                },
            )
            u3 = client.post(
                "/api/v1/auth/register",
                json={
                    "full_name": "Stranger",
                    "email": "ws_stranger@example.com",
                    "password": "StrongPassword123!",
                },
            )
            t1 = u1.json()["access_token"]
            t2 = u2.json()["access_token"]
            t3 = u3.json()["access_token"]

            inv = client.post(
                "/api/v1/guardians/invite",
                headers={"Authorization": f"Bearer {t1}"},
                json={"guardian_email": "ws_guardian@example.com", "can_view_live_location": True},
            )
            client.patch(
                f"/api/v1/guardians/{inv.json()['id']}/accept",
                headers={"Authorization": f"Bearer {t2}"},
            )

            sos = client.post(
                "/api/v1/sos",
                headers={"Authorization": f"Bearer {t1}"},
                json={"trigger_type": "MANUAL", "latitude": 28.61, "longitude": 77.20},
            )
            sos_id = sos.json()["id"]

            # Unauthorized user is rejected with WS_1008_POLICY_VIOLATION
            with client.websocket_connect(f"/api/v1/ws/sos/{sos_id}") as bad_ws:
                bad_ws.send_json({"type": "auth", "token": t3})
                try:
                    bad_ws.receive_json()
                    raise AssertionError("Unauthorized user should not receive updates")
                except WebSocketDisconnect as exc:
                    assert exc.code == 1008

            # Accepted guardian receives multiple location updates on a single connection
            with client.websocket_connect(f"/api/v1/ws/sos/{sos_id}") as ws:
                ws.send_json({"type": "auth", "token": t2})
                for lat in (28.615, 28.619):
                    upd = client.post(
                        f"/api/v1/sos/{sos_id}/locations",
                        headers={"Authorization": f"Bearer {t1}"},
                        json={"latitude": lat, "longitude": 77.21, "battery_level": 75},
                    )
                    assert upd.status_code == 200
                    frame = ws.receive_json()
                    assert frame["type"] == "location_update"
                    assert frame["latitude"] == lat
    finally:
        app.dependency_overrides.clear()


async def test_sos_event_id_deduplication_prevents_duplicates() -> None:
    session = _setup_sos_db()
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            reg = await client.post(
                "/api/v1/auth/register",
                json={
                    "full_name": "Offline Replay User",
                    "email": "replay@example.com",
                    "password": "StrongPassword123!",
                },
            )
            token = reg.json()["access_token"]
            create_evt = str(uuid.uuid4())

            first_sos = await client.post(
                "/api/v1/sos",
                headers={"Authorization": f"Bearer {token}"},
                json={
                    "trigger_type": "MANUAL",
                    "latitude": 28.61,
                    "longitude": 77.2,
                    "event_id": create_evt,
                },
            )
            assert first_sos.status_code == 201
            sos_id = first_sos.json()["id"]

            # Replaying same event_id does not create a second SOS event
            replay_sos = await client.post(
                "/api/v1/sos",
                headers={"Authorization": f"Bearer {token}"},
                json={
                    "trigger_type": "MANUAL",
                    "latitude": 28.61,
                    "longitude": 77.2,
                    "event_id": create_evt,
                },
            )
            assert replay_sos.status_code == 201
            assert replay_sos.json()["id"] == sos_id
            assert len(session.events) == 1

            # Replaying same location event_id does not insert duplicate location rows
            loc_evt = str(uuid.uuid4())
            loc_1 = await client.post(
                f"/api/v1/sos/{sos_id}/locations",
                headers={"Authorization": f"Bearer {token}"},
                json={"latitude": 28.612, "longitude": 77.202, "event_id": loc_evt},
            )
            loc_2 = await client.post(
                f"/api/v1/sos/{sos_id}/locations",
                headers={"Authorization": f"Bearer {token}"},
                json={"latitude": 28.612, "longitude": 77.202, "event_id": loc_evt},
            )
            assert loc_1.status_code == 200
            assert loc_2.status_code == 200
            assert loc_1.json()["id"] == loc_2.json()["id"]
            assert len(session.locations) == 2  # 1 initial + 1 deduplicated update
    finally:
        app.dependency_overrides.clear()
