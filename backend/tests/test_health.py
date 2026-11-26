from unittest.mock import AsyncMock, patch

from httpx import ASGITransport, AsyncClient

from app.main import app


async def test_health_check_healthy() -> None:
    """Verify /api/v1/health returns 200 when database and PostGIS are reachable."""
    with patch(
        "app.api.v1.health.check_db_connection",
        new=AsyncMock(return_value=(True, "3.4 USE_GEOS=1")),
    ):
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            response = await client.get("/api/v1/health")

    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "healthy"
    assert body["database"]["connected"] is True
    assert body["database"]["postgis_version"] == "3.4 USE_GEOS=1"
    assert "X-Request-ID" in response.headers


async def test_health_check_degraded_when_db_unavailable() -> None:
    """Verify /api/v1/health returns 503 when database is unreachable."""
    with patch(
        "app.api.v1.health.check_db_connection",
        new=AsyncMock(return_value=(False, None)),
    ):
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            response = await client.get("/api/v1/health")

    assert response.status_code == 503
    body = response.json()
    assert body["status"] == "degraded"
    assert body["database"]["connected"] is False
