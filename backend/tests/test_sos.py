import uuid
from collections.abc import AsyncGenerator
from datetime import UTC, datetime

from httpx import ASGITransport, AsyncClient

from app.core.database import get_db
from app.main import app
from app.middleware.rate_limit import auth_rate_limiter
from app.models.guardian_link import GuardianLink
from app.models.sos import SOSEvent, SOSLocation
from app.models.user import User
from app.services.notification_service import notification_service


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
    notification_service.dispatched_records.clear()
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
