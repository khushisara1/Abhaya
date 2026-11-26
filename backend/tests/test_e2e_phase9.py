import hashlib
import hmac
import json
import uuid
from collections.abc import AsyncGenerator
from datetime import UTC, datetime
from unittest.mock import AsyncMock, patch

from httpx import ASGITransport, AsyncClient

from app.core.config import get_settings
from app.core.database import get_db
from app.integrations.routing_client import CandidateRoute
from app.main import app
from app.middleware.rate_limit import auth_rate_limiter
from app.models.audit_log import AuditLog
from app.models.guardian_link import GuardianLink
from app.models.incident import IncidentReport
from app.models.sos import SOSEvent, SOSLocation
from app.models.user import User


class _FakeResult:
    def __init__(self, items: list[object], scalar_val: object | None = None) -> None:
        self._items = items
        self._scalar = scalar_val

    def scalar_one(self) -> object | None:
        return self._scalar

    def scalar_one_or_none(self) -> object | None:
        return self._items[0] if self._items else None

    def scalars(self) -> "_FakeResult":
        return self

    def all(self) -> list[object]:
        return self._items


class FullPlatformInMemorySession:
    """Unified in-memory async session for Phase 9 E2E workflow verification."""

    def __init__(self) -> None:
        self.users: dict[uuid.UUID, User] = {}
        self.links: dict[uuid.UUID, GuardianLink] = {}
        self.events: dict[uuid.UUID, SOSEvent] = {}
        self.locations: list[SOSLocation] = []
        self.incidents: dict[uuid.UUID, IncidentReport] = {}
        self.audit_logs: list[AuditLog] = []
        self._loc_seq = 1
        self._audit_seq = 1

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
        elif isinstance(obj, IncidentReport):
            obj.id = obj.id or uuid.uuid4()
            obj.created_at = obj.created_at or now
            obj.occurred_at = obj.occurred_at or now
            self.incidents[obj.id] = obj
        elif isinstance(obj, AuditLog):
            obj.id = self._audit_seq
            self._audit_seq += 1
            obj.created_at = obj.created_at or now
            self.audit_logs.append(obj)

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

        if "count(*)" in sql:
            if "FROM users" in sql:
                return _FakeResult([], scalar_val=len(self.users))
            if "FROM sos_events" in sql:
                cnt = sum(1 for e in self.events.values() if e.status == "ACTIVE")
                return _FakeResult([], scalar_val=cnt)
            if "FROM incident_reports" in sql:
                st = vals[0] if vals else "PENDING"
                cnt = sum(1 for i in self.incidents.values() if i.moderation_status == st)
                return _FakeResult([], scalar_val=cnt)
        if "FROM users" in sql:
            if "users.id =" in sql:
                u = self.users.get(vals[0])
                return _FakeResult([u] if u else [])
            if "users.email =" in sql:
                return _FakeResult([u for u in self.users.values() if u.email == vals[0]])
            if "users.phone_e164 =" in sql:
                return _FakeResult([u for u in self.users.values() if u.phone_e164 == vals[0]])
        if "FROM sos_events JOIN guardian_links" in sql:
            gid = vals[0]
            rows = []
            for ev in self.events.values():
                if ev.status != "ACTIVE":
                    continue
                for lk in self.links.values():
                    if (
                        lk.user_id == ev.user_id
                        and lk.guardian_user_id == gid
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
        if "FROM sos_locations" in sql:
            locs = [loc for loc in self.locations if loc.sos_event_id == vals[0]]
            locs.sort(key=lambda x: x.recorded_at, reverse=True)
            return _FakeResult(locs[:1])
        if "FROM incident_reports" in sql:
            if "incident_reports.id =" in sql:
                rep = self.incidents.get(vals[0])
                return _FakeResult([rep] if rep else [])
            if "PENDING" in sql:
                return _FakeResult(
                    [i for i in self.incidents.values() if i.moderation_status == "PENDING"]
                )
            return _FakeResult(
                [i for i in self.incidents.values() if i.moderation_status != "REJECTED"]
            )
        if "FROM audit_logs" in sql:
            return _FakeResult(list(reversed(self.audit_logs)))
        return _FakeResult([])


async def test_e2e_cross_feature_safety_and_security() -> None:
    session = FullPlatformInMemorySession()

    async def _override() -> AsyncGenerator[FullPlatformInMemorySession, None]:
        yield session

    app.dependency_overrides[get_db] = _override
    auth_rate_limiter.reset()
    settings = get_settings()
    orig_secret = settings.whatsapp_app_secret
    settings.whatsapp_app_secret = "e2e-wa-secret"

    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            # 1. Register user, guardian, and admin
            u_res = await client.post(
                "/api/v1/auth/register",
                json={
                    "full_name": "E2E User",
                    "email": "e2e.user@example.com",
                    "phone_e164": "+919111222333",
                    "password": "StrongPassword123!",
                },
            )
            g_res = await client.post(
                "/api/v1/auth/register",
                json={
                    "full_name": "E2E Guardian",
                    "email": "e2e.guardian@example.com",
                    "password": "StrongPassword123!",
                },
            )
            a_res = await client.post(
                "/api/v1/auth/register",
                json={
                    "full_name": "E2E Admin",
                    "email": "e2e.admin@example.com",
                    "password": "StrongPassword123!",
                },
            )
            u_tok = u_res.json()["access_token"]
            g_tok = g_res.json()["access_token"]
            a_tok = a_res.json()["access_token"]
            session.users[uuid.UUID(a_res.json()["user"]["id"])].role = "admin"

            # 2. Guardian link
            inv = await client.post(
                "/api/v1/guardians/invite",
                headers={"Authorization": f"Bearer {u_tok}"},
                json={"guardian_email": "e2e.guardian@example.com", "can_view_live_location": True},
            )
            link_id = inv.json()["id"]
            await client.patch(
                f"/api/v1/guardians/{link_id}/accept",
                headers={"Authorization": f"Bearer {g_tok}"},
            )

            # 3. Acoustic SOS trigger & guardian alert visibility
            sos = await client.post(
                "/api/v1/sos",
                headers={"Authorization": f"Bearer {u_tok}"},
                json={
                    "trigger_type": "ACOUSTIC",
                    "latitude": 28.61,
                    "longitude": 77.21,
                    "battery_level": 75,
                },
            )
            assert sos.status_code == 201
            sos_id = sos.json()["id"]

            g_active = await client.get(
                "/api/v1/sos/active", headers={"Authorization": f"Bearer {g_tok}"}
            )
            assert len(g_active.json()["guardian_active_alerts"]) == 1

            # 4. Cancel SOS via signed WhatsApp SAFE message
            wa_body = json.dumps(
                {
                    "entry": [
                        {
                            "changes": [
                                {
                                    "value": {
                                        "messages": [
                                            {
                                                "from": "919111222333",
                                                "type": "text",
                                                "text": {"body": "SAFE"},
                                            }
                                        ]
                                    }
                                }
                            ]
                        }
                    ]
                }
            ).encode("utf-8")
            sig = "sha256=" + hmac.new(b"e2e-wa-secret", wa_body, hashlib.sha256).hexdigest()
            wa_res = await client.post(
                "/api/v1/webhooks/whatsapp",
                content=wa_body,
                headers={"X-Hub-Signature-256": sig},
            )
            assert wa_res.status_code == 200
            assert session.events[uuid.UUID(sos_id)].status == "CANCELLED"

            # 5. Incident report -> Admin moderation -> Safe-Route scoring
            inc = await client.post(
                "/api/v1/incidents",
                headers={"Authorization": f"Bearer {u_tok}"},
                json={
                    "latitude": 28.614,
                    "longitude": 77.209,
                    "category": "stalking",
                    "severity": 5,
                },
            )
            inc_id = inc.json()["id"]
            await client.patch(
                f"/api/v1/admin/incidents/{inc_id}",
                headers={"Authorization": f"Bearer {a_tok}"},
                json={"moderation_status": "VERIFIED"},
            )

            with patch(
                "app.services.safe_route_service.fetch_walking_routes",
                new=AsyncMock(
                    return_value=[
                        CandidateRoute(
                            "osrm", 1000.0, 800.0, [[28.6139, 77.2090], [28.615, 77.210]]
                        )
                    ]
                ),
            ):
                routes = await client.post(
                    "/api/v1/routes/safe",
                    json={
                        "origin_lat": 28.6139,
                        "origin_lng": 77.209,
                        "dest_lat": 28.615,
                        "dest_lng": 77.210,
                    },
                )
            assert routes.json()["routes"][0]["risk_score"] == 5.0

            # 6. Rate limiting check (exceeding 20 requests/min on /auth/login returns 429)
            auth_rate_limiter.reset()
            statuses = []
            for _ in range(21):
                r = await client.post(
                    "/api/v1/auth/login",
                    json={"email": "e2e.user@example.com", "password": "wrong"},
                )
                statuses.append(r.status_code)
            assert statuses[-1] == 429
    finally:
        settings.whatsapp_app_secret = orig_secret
        app.dependency_overrides.clear()
