import uuid
from collections.abc import AsyncGenerator
from datetime import UTC, datetime

from httpx import ASGITransport, AsyncClient

from app.core.database import get_db
from app.main import app
from app.middleware.rate_limit import auth_rate_limiter
from app.models.audit_log import AuditLog
from app.models.incident import IncidentReport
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


class InMemoryAdminSession:
    """Async session double supporting Users, IncidentReports, and AuditLogs."""

    def __init__(self) -> None:
        self.users: dict[uuid.UUID, User] = {}
        self.incidents: dict[uuid.UUID, IncidentReport] = {}
        self.audit_logs: list[AuditLog] = []
        self._audit_seq = 1

    def add(self, obj: object) -> None:
        now = datetime.now(UTC)
        if isinstance(obj, User):
            obj.id = obj.id or uuid.uuid4()
            obj.created_at = obj.created_at or now
            obj.updated_at = obj.updated_at or now
            self.users[obj.id] = obj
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
        return None

    async def execute(self, stmt: object) -> _FakeResult:
        sql = str(stmt)
        params = stmt.compile().params  # type: ignore[attr-defined]
        vals = list(params.values())

        if "count(*)" in sql:
            if "FROM users" in sql:
                return _FakeResult([], scalar_val=len(self.users))
            if "FROM sos_events" in sql:
                return _FakeResult([], scalar_val=0)
            if "FROM incident_reports" in sql:
                status_val = vals[0] if vals else "PENDING"
                cnt = sum(1 for i in self.incidents.values() if i.moderation_status == status_val)
                return _FakeResult([], scalar_val=cnt)
        if "FROM users" in sql:
            if "users.id =" in sql:
                u = self.users.get(vals[0])
                return _FakeResult([u] if u else [])
            if "users.email =" in sql:
                return _FakeResult([u for u in self.users.values() if u.email == vals[0]])
        if "FROM incident_reports" in sql:
            if "incident_reports.id =" in sql:
                rep = self.incidents.get(vals[0])
                return _FakeResult([rep] if rep else [])
            return _FakeResult(
                [i for i in self.incidents.values() if i.moderation_status == "PENDING"]
            )
        if "FROM audit_logs" in sql:
            return _FakeResult(list(reversed(self.audit_logs)))
        return _FakeResult([])


async def test_admin_rbac_moderation_and_audit_logs() -> None:
    session = InMemoryAdminSession()

    async def _override() -> AsyncGenerator[InMemoryAdminSession, None]:
        yield session

    app.dependency_overrides[get_db] = _override
    auth_rate_limiter.reset()

    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            u1 = await client.post(
                "/api/v1/auth/register",
                json={
                    "full_name": "Regular User",
                    "email": "user.admin.test@example.com",
                    "password": "StrongPassword123!",
                },
            )
            u2 = await client.post(
                "/api/v1/auth/register",
                json={
                    "full_name": "Admin Operator",
                    "email": "admin.op@example.com",
                    "password": "StrongPassword123!",
                },
            )
            user_token = u1.json()["access_token"]
            admin_token = u2.json()["access_token"]
            admin_id = uuid.UUID(u2.json()["user"]["id"])
            session.users[admin_id].role = "admin"

            # Regular user cannot access admin routes
            forbidden = await client.get(
                "/api/v1/admin/overview",
                headers={"Authorization": f"Bearer {user_token}"},
            )
            assert forbidden.status_code == 403

            # User submits an incident
            inc = await client.post(
                "/api/v1/incidents",
                headers={"Authorization": f"Bearer {user_token}"},
                json={
                    "latitude": 28.6139,
                    "longitude": 77.2090,
                    "category": "harassment",
                    "severity": 4,
                    "description": "Reported incident",
                },
            )
            inc_id = inc.json()["id"]

            # Admin views overview (no PII)
            ov = await client.get(
                "/api/v1/admin/overview",
                headers={"Authorization": f"Bearer {admin_token}"},
            )
            assert ov.status_code == 200
            assert ov.json()["pending_incidents_count"] == 1

            # Admin moderates incident
            mod = await client.patch(
                f"/api/v1/admin/incidents/{inc_id}",
                headers={"Authorization": f"Bearer {admin_token}"},
                json={"moderation_status": "VERIFIED"},
            )
            assert mod.status_code == 200
            assert mod.json()["moderation_status"] == "VERIFIED"
            assert "reporter_id" not in mod.json()

            # Audit logs record both actions
            logs = await client.get(
                "/api/v1/admin/audit-logs",
                headers={"Authorization": f"Bearer {admin_token}"},
            )
            assert logs.status_code == 200
            actions = [entry["action"] for entry in logs.json()]
            assert "VIEW_ADMIN_OVERVIEW" in actions
            assert "MODERATE_INCIDENT" in actions
    finally:
        app.dependency_overrides.clear()
