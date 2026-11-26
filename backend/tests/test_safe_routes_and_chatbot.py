import uuid
from collections.abc import AsyncGenerator
from datetime import UTC, datetime
from unittest.mock import AsyncMock, patch

from httpx import ASGITransport, AsyncClient

from app.core.database import get_db
from app.integrations.routing_client import CandidateRoute
from app.main import app
from app.middleware.rate_limit import auth_rate_limiter
from app.models.incident import IncidentReport
from app.models.user import User
from app.services.chatbot_service import redact_pii


class _FakeResult:
    def __init__(self, items: list[object]) -> None:
        self._items = items

    def scalar_one_or_none(self) -> object | None:
        return self._items[0] if self._items else None

    def scalars(self) -> "_FakeResult":
        return self

    def all(self) -> list[object]:
        return self._items


class InMemoryGeoSession:
    """Async session double supporting Users and IncidentReports."""

    def __init__(self) -> None:
        self.users: dict[uuid.UUID, User] = {}
        self.incidents: list[IncidentReport] = []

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
            self.incidents.append(obj)

    async def commit(self) -> None:
        return None

    async def refresh(self, obj: object) -> None:
        return None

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
        if "FROM incident_reports" in sql:
            return _FakeResult(
                [inc for inc in self.incidents if inc.moderation_status != "REJECTED"]
            )
        return _FakeResult([])


def _setup_geo_db() -> InMemoryGeoSession:
    session = InMemoryGeoSession()

    async def _override() -> AsyncGenerator[InMemoryGeoSession, None]:
        yield session

    app.dependency_overrides[get_db] = _override
    auth_rate_limiter.reset()
    return session


async def test_incidents_safe_routes_and_chatbot_grounding() -> None:
    _setup_geo_db()
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            reg = await client.post(
                "/api/v1/auth/register",
                json={
                    "full_name": "Priya Verma",
                    "email": "priya@example.com",
                    "password": "StrongPassword123!",
                },
            )
            token = reg.json()["access_token"]

            # Insufficient data before any incident exists
            with patch(
                "app.services.safe_route_service.fetch_walking_routes",
                new=AsyncMock(
                    return_value=[
                        CandidateRoute(
                            provider="osrm",
                            distance_m=1200.0,
                            duration_s=900.0,
                            coordinates=[[28.6139, 77.2090], [28.6200, 77.2150]],
                        )
                    ]
                ),
            ):
                empty_route = await client.post(
                    "/api/v1/routes/safe",
                    json={
                        "origin_lat": 28.6139,
                        "origin_lng": 77.2090,
                        "dest_lat": 28.6200,
                        "dest_lng": 77.2150,
                    },
                )
            assert empty_route.status_code == 200
            assert empty_route.json()["routes"][0]["risk_level"] == "insufficient_data"

            # Report an incident near route
            inc = await client.post(
                "/api/v1/incidents",
                headers={"Authorization": f"Bearer {token}"},
                json={
                    "latitude": 28.6140,
                    "longitude": 77.2091,
                    "category": "poor_lighting",
                    "severity": 4,
                    "description": "Streetlights out near crossing",
                },
            )
            assert inc.status_code == 201
            assert "reporter_id" not in inc.json()

            # Public nearby endpoint is anonymized
            nearby = await client.get("/api/v1/incidents/nearby?lat=28.614&lng=77.209")
            assert nearby.status_code == 200
            assert len(nearby.json()) == 1
            assert "reporter_id" not in nearby.json()[0]

            # Route scoring reflects the nearby incident
            with patch(
                "app.services.safe_route_service.fetch_walking_routes",
                new=AsyncMock(
                    return_value=[
                        CandidateRoute(
                            provider="osrm",
                            distance_m=1200.0,
                            duration_s=900.0,
                            coordinates=[[28.6139, 77.2090], [28.6200, 77.2150]],
                        )
                    ]
                ),
            ):
                scored = await client.post(
                    "/api/v1/routes/safe",
                    json={
                        "origin_lat": 28.6139,
                        "origin_lng": 77.2090,
                        "dest_lat": 28.6200,
                        "dest_lng": 77.2150,
                    },
                )
            assert scored.status_code == 200
            assert scored.json()["routes"][0]["nearby_incidents_count"] == 1
            assert scored.json()["routes"][0]["risk_score"] > 0

            # Grounded chatbot query (Zero FIR)
            rag_ok = await client.post(
                "/api/v1/chatbot/query",
                headers={"Authorization": f"Bearer {token}"},
                json={"query": "Can I file a Zero FIR at any police station?", "language": "en"},
            )
            assert rag_ok.status_code == 200
            assert rag_ok.json()["grounded"] is True
            assert any(c["source_id"] == "IN-BNSS-173-ZERO-FIR" for c in rag_ok.json()["citations"])

            # Out-of-corpus query refuses to fabricate
            rag_refusal = await client.post(
                "/api/v1/chatbot/query",
                headers={"Authorization": f"Bearer {token}"},
                json={"query": "What is the capital of Mars in 2099?", "language": "en"},
            )
            assert rag_refusal.status_code == 200
            assert rag_refusal.json()["grounded"] is False
            assert rag_refusal.json()["citations"] == []
    finally:
        app.dependency_overrides.clear()


def test_pii_redaction() -> None:
    cleaned = redact_pii("Contact me at jane@example.com or +91 9876543210")
    assert "[REDACTED_EMAIL]" in cleaned
    assert "[REDACTED_PHONE]" in cleaned
