import uuid
from collections.abc import AsyncGenerator
from datetime import UTC, datetime
from unittest.mock import AsyncMock, patch

from httpx import ASGITransport, AsyncClient

from app.core.database import get_db
from app.integrations.routing_client import CandidateRoute, RoutingProviderUnavailableError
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


async def test_postgis_query_coordinate_validation_moderation_and_osrm_failure() -> None:
    session = _setup_geo_db()
    captured_sql: list[str] = []
    orig_execute = session.execute

    async def _recording_execute(stmt: object) -> _FakeResult:
        captured_sql.append(str(stmt))
        return await orig_execute(stmt)

    session.execute = _recording_execute  # type: ignore[method-assign]

    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            reg = await client.post(
                "/api/v1/auth/register",
                json={
                    "full_name": "Map Tester",
                    "email": "maptester@example.com",
                    "password": "StrongPassword123!",
                },
            )
            token = reg.json()["access_token"]

            # 1) Out-of-range coordinates rejected with 422
            bad_nearby = await client.get("/api/v1/incidents/nearby?lat=95&lng=77.2")
            assert bad_nearby.status_code == 422

            bad_route = await client.post(
                "/api/v1/routes/safe",
                json={
                    "origin_lat": 28.6,
                    "origin_lng": 185.0,
                    "dest_lat": 28.62,
                    "dest_lng": 77.21,
                },
            )
            assert bad_route.status_code == 422

            bad_inc = await client.post(
                "/api/v1/incidents",
                headers={"Authorization": f"Bearer {token}"},
                json={
                    "latitude": -91.0,
                    "longitude": 77.2,
                    "category": "poor_lighting",
                    "severity": 3,
                },
            )
            assert bad_inc.status_code == 422

            # 2) PostGIS ST_DWithin query & moderation breakdown (VERIFIED vs PENDING vs REJECTED)
            await client.post(
                "/api/v1/incidents",
                headers={"Authorization": f"Bearer {token}"},
                json={
                    "latitude": 28.6140,
                    "longitude": 77.2091,
                    "category": "poor_lighting",
                    "severity": 4,
                },
            )
            session.incidents[0].moderation_status = "VERIFIED"
            await client.post(
                "/api/v1/incidents",
                headers={"Authorization": f"Bearer {token}"},
                json={
                    "latitude": 28.6141,
                    "longitude": 77.2092,
                    "category": "harassment",
                    "severity": 4,
                },
            )
            # Add a REJECTED report that must be excluded
            await client.post(
                "/api/v1/incidents",
                headers={"Authorization": f"Bearer {token}"},
                json={
                    "latitude": 28.6142,
                    "longitude": 77.2093,
                    "category": "other",
                    "severity": 5,
                },
            )
            session.incidents[2].moderation_status = "REJECTED"

            with patch(
                "app.services.safe_route_service.fetch_walking_routes",
                new=AsyncMock(
                    return_value=[
                        CandidateRoute(
                            provider="osrm",
                            distance_m=1000.0,
                            duration_s=800.0,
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
            route = scored.json()["routes"][0]
            assert route["verified_incidents_count"] == 1
            assert route["unverified_incidents_count"] == 1
            assert route["nearby_incidents_count"] == 2
            # 1 VERIFIED (4 * 1.0) + 1 PENDING (4 * 0.5) = 6.0; REJECTED excluded
            assert route["risk_score"] == 6.0
            assert "1 verified and 1 unverified" in scored.json()["data_coverage_note"]
            assert any("ST_DWithin" in sql for sql in captured_sql)

            # 3) Explicit 503 when OSRM fails/times out (no straight-line fallback)
            with patch(
                "app.services.safe_route_service.fetch_walking_routes",
                new=AsyncMock(
                    side_effect=RoutingProviderUnavailableError(
                        "Walking route provider (OSRM) is temporarily unavailable."
                    )
                ),
            ):
                failed_route = await client.post(
                    "/api/v1/routes/safe",
                    json={
                        "origin_lat": 28.6139,
                        "origin_lng": 77.2090,
                        "dest_lat": 28.6200,
                        "dest_lng": 77.2150,
                    },
                )
            assert failed_route.status_code == 503
            assert "OSRM" in failed_route.json()["detail"]

            # 4) Chatbot Hindi grounding, missing-source refusal, and unsupported language rejection
            hi_rag = await client.post(
                "/api/v1/chatbot/query",
                headers={"Authorization": f"Bearer {token}"},
                json={"query": "Can I file a Zero FIR at any police station?", "language": "hi"},
            )
            assert hi_rag.status_code == 200
            assert hi_rag.json()["grounded"] is True
            assert hi_rag.json()["language"] == "hi"
            assert len(hi_rag.json()["citations"]) >= 1

            bad_lang = await client.post(
                "/api/v1/chatbot/query",
                headers={"Authorization": f"Bearer {token}"},
                json={"query": "Zero FIR", "language": "ta"},
            )
            assert bad_lang.status_code == 422

            refusal_hi = await client.post(
                "/api/v1/chatbot/query",
                headers={"Authorization": f"Bearer {token}"},
                json={"query": "Mars planet tax rules 2099", "language": "hi"},
            )
            assert refusal_hi.status_code == 200
            assert refusal_hi.json()["grounded"] is False
            assert refusal_hi.json()["provider"] == "verified-refusal"
            assert refusal_hi.json()["citations"] == []
    finally:
        app.dependency_overrides.clear()
