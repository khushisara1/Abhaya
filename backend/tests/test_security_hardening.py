import uuid
from collections.abc import AsyncGenerator
from datetime import UTC, datetime

import pytest
from httpx import ASGITransport, AsyncClient

from app.core.config import Settings, validate_production_settings
from app.core.database import get_db
from app.core.security import clear_revoked_token_cache
from app.main import app
from app.middleware.rate_limit import auth_rate_limiter
from app.models.revoked_token import RevokedToken
from app.models.user import User


class _FakeResult:
    def __init__(self, items: list[object]) -> None:
        self._items = items

    def scalar_one_or_none(self) -> object | None:
        return self._items[0] if self._items else None


class InMemorySecuritySession:
    """Async session double supporting User and RevokedToken persistence."""

    def __init__(self) -> None:
        self.users: dict[uuid.UUID, User] = {}
        self.revoked_tokens: dict[str, RevokedToken] = {}

    def add(self, obj: object) -> None:
        now = datetime.now(UTC)
        if isinstance(obj, User):
            obj.id = obj.id or uuid.uuid4()
            obj.created_at = obj.created_at or now
            obj.updated_at = obj.updated_at or now
            self.users[obj.id] = obj
        elif isinstance(obj, RevokedToken):
            self.revoked_tokens[obj.jti] = obj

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
        if "FROM revoked_tokens" in sql and vals:
            row = self.revoked_tokens.get(str(vals[0]))
            return _FakeResult([row] if row else [])
        return _FakeResult([])


def test_production_secret_and_cors_validation() -> None:
    # Development mode allows default dev key
    dev_settings = Settings(app_env="development")
    validate_production_settings(dev_settings)

    # Production mode rejects default or short JWT_SECRET_KEY
    with pytest.raises(ValueError, match="JWT_SECRET_KEY"):
        validate_production_settings(
            Settings(
                app_env="production",
                jwt_secret_key="dev-insecure-change-in-production-32bytes",
            )
        )
    with pytest.raises(ValueError, match="JWT_SECRET_KEY"):
        validate_production_settings(
            Settings(app_env="production", jwt_secret_key="too-short")
        )

    # Production mode rejects wildcard CORS
    with pytest.raises(ValueError, match="CORS_ORIGINS"):
        validate_production_settings(
            Settings(
                app_env="production",
                jwt_secret_key="a" * 40,
                cors_origins="*",
            )
        )

    # Valid production settings pass
    validate_production_settings(
        Settings(
            app_env="production",
            jwt_secret_key="a" * 40,
            cors_origins="https://abhaya-chi.vercel.app",
        )
    )


async def test_persisted_refresh_token_revocation_survives_cache_clear() -> None:
    session = InMemorySecuritySession()

    async def _override() -> AsyncGenerator[InMemorySecuritySession, None]:
        yield session

    app.dependency_overrides[get_db] = _override
    auth_rate_limiter.reset()
    clear_revoked_token_cache()

    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            reg = await client.post(
                "/api/v1/auth/register",
                json={
                    "full_name": "Sec User",
                    "email": "secuser@example.com",
                    "password": "StrongPassword123!",
                },
            )
            assert reg.status_code == 201
            cookie_header = reg.headers.get("set-cookie", "")
            assert "abhaya_refresh_token=" in cookie_header

            # Rotate once -> old refresh token is persisted in revoked_tokens
            first_refresh = await client.post("/api/v1/auth/refresh")
            assert first_refresh.status_code == 200
            assert len(session.revoked_tokens) == 1

            # Logout -> second refresh token is also persisted
            logout_res = await client.post("/api/v1/auth/logout")
            assert logout_res.status_code == 204
            assert len(session.revoked_tokens) == 2

            # Simulate server restart by clearing in-memory JTI cache
            clear_revoked_token_cache()

            # Reusing a persisted revoked token must still fail with 401
            old_jti_token = reg.cookies.get("abhaya_refresh_token")
            replay = await client.post(
                "/api/v1/auth/refresh",
                json={"refresh_token": old_jti_token},
            )
            assert replay.status_code == 401
    finally:
        clear_revoked_token_cache()
        app.dependency_overrides.clear()


async def test_protected_endpoint_access_control() -> None:
    session = InMemorySecuritySession()

    async def _override() -> AsyncGenerator[InMemorySecuritySession, None]:
        yield session

    app.dependency_overrides[get_db] = _override
    auth_rate_limiter.reset()

    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            unauth_me = await client.get("/api/v1/users/me")
            assert unauth_me.status_code == 401

            unauth_admin = await client.get("/api/v1/admin/overview")
            assert unauth_admin.status_code == 401

            reg = await client.post(
                "/api/v1/auth/register",
                json={
                    "full_name": "Normal User",
                    "email": "normal@example.com",
                    "password": "StrongPassword123!",
                },
            )
            token = reg.json()["access_token"]
            forbidden_admin = await client.get(
                "/api/v1/admin/overview",
                headers={"Authorization": f"Bearer {token}"},
            )
            assert forbidden_admin.status_code == 403
    finally:
        app.dependency_overrides.clear()
