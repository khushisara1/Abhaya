import uuid
from collections.abc import AsyncGenerator
from datetime import UTC, datetime

from httpx import ASGITransport, AsyncClient

from app.core.database import get_db
from app.main import app
from app.middleware.rate_limit import auth_rate_limiter
from app.models.guardian_link import GuardianLink
from app.models.user import User


class _FakeResult:
    def __init__(self, items: list[object]) -> None:
        self._items = items

    def scalar_one_or_none(self) -> object | None:
        return self._items[0] if self._items else None

    def scalars(self) -> "_FakeResult":
        return self

    def all(self) -> list[object]:
        return self._items


class InMemoryAsyncSession:
    """Minimal async session double for deterministic unit/API testing."""

    def __init__(self, users: dict[uuid.UUID, User], links: dict[uuid.UUID, GuardianLink]) -> None:
        self.users = users
        self.links = links

    def add(self, obj: object) -> None:
        now = datetime.now(UTC)
        if isinstance(obj, User):
            if not obj.id:
                obj.id = uuid.uuid4()
            obj.created_at = obj.created_at or now
            obj.updated_at = obj.updated_at or now
            self.users[obj.id] = obj
        elif isinstance(obj, GuardianLink):
            if not obj.id:
                obj.id = uuid.uuid4()
            obj.created_at = obj.created_at or now
            obj.user = self.users.get(obj.user_id)  # type: ignore[assignment]
            obj.guardian_user = self.users.get(obj.guardian_user_id)  # type: ignore[assignment]
            self.links[obj.id] = obj

    async def commit(self) -> None:
        return None

    async def refresh(self, obj: object) -> None:
        if isinstance(obj, GuardianLink):
            obj.user = self.users.get(obj.user_id)  # type: ignore[assignment]
            obj.guardian_user = self.users.get(obj.guardian_user_id)  # type: ignore[assignment]

    async def delete(self, obj: object) -> None:
        if isinstance(obj, User):
            self.users.pop(obj.id, None)
        elif isinstance(obj, GuardianLink):
            self.links.pop(obj.id, None)

    async def execute(self, stmt: object) -> _FakeResult:
        sql = str(stmt)
        params = stmt.compile().params  # type: ignore[attr-defined]
        if "FROM users" in sql:
            if "users.id =" in sql:
                uid = next(iter(params.values()))
                user = self.users.get(uid)
                return _FakeResult([user] if user else [])
            if "users.email =" in sql:
                email = next(iter(params.values()))
                matches = [u for u in self.users.values() if u.email == email]
                return _FakeResult(matches)
            if "users.phone_e164 =" in sql:
                phone = next(iter(params.values()))
                matches = [u for u in self.users.values() if u.phone_e164 == phone]
                return _FakeResult(matches)
        if "FROM guardian_links" in sql:
            vals = list(params.values())
            if "guardian_links.id =" in sql:
                link = self.links.get(vals[0])
                return _FakeResult([link] if link else [])
            if "guardian_links.user_id =" in sql and "guardian_links.guardian_user_id =" in sql:
                matches = [
                    lk
                    for lk in self.links.values()
                    if lk.user_id == vals[0] and lk.guardian_user_id == vals[1]
                ]
                return _FakeResult(matches)
            if "guardian_links.user_id =" in sql:
                matches = [lk for lk in self.links.values() if lk.user_id == vals[0]]
                return _FakeResult(matches)
            if "guardian_links.guardian_user_id =" in sql:
                matches = [lk for lk in self.links.values() if lk.guardian_user_id == vals[0]]
                return _FakeResult(matches)
        return _FakeResult([])


def _setup_fake_db() -> tuple[dict[uuid.UUID, User], dict[uuid.UUID, GuardianLink]]:
    users: dict[uuid.UUID, User] = {}
    links: dict[uuid.UUID, GuardianLink] = {}

    async def _override_get_db() -> AsyncGenerator[InMemoryAsyncSession, None]:
        yield InMemoryAsyncSession(users, links)

    app.dependency_overrides[get_db] = _override_get_db
    auth_rate_limiter.reset()
    return users, links


async def test_register_login_refresh_and_profile_flow() -> None:
    _setup_fake_db()
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            reg = await client.post(
                "/api/v1/auth/register",
                json={
                    "full_name": "Ananya Sharma",
                    "email": "ananya@example.com",
                    "phone_e164": "+919876543210",
                    "password": "StrongPassword123!",
                    "preferred_lang": "en",
                },
            )
            assert reg.status_code == 201
            token = reg.json()["access_token"]
            assert reg.json()["user"]["role"] == "user"
            assert "abhaya_refresh_token" in reg.cookies

            dup = await client.post(
                "/api/v1/auth/register",
                json={
                    "full_name": "Ananya Dup",
                    "email": "ananya@example.com",
                    "password": "StrongPassword123!",
                },
            )
            assert dup.status_code == 409

            bad_login = await client.post(
                "/api/v1/auth/login",
                json={"email": "ananya@example.com", "password": "wrong"},
            )
            assert bad_login.status_code == 401

            login = await client.post(
                "/api/v1/auth/login",
                json={"email": "ananya@example.com", "password": "StrongPassword123!"},
            )
            assert login.status_code == 200
            old_refresh = login.cookies.get("abhaya_refresh_token")
            assert old_refresh

            refreshed = await client.post(
                "/api/v1/auth/refresh",
                json={"refresh_token": old_refresh},
            )
            assert refreshed.status_code == 200

            client.cookies.clear()
            replay = await client.post(
                "/api/v1/auth/refresh",
                json={"refresh_token": old_refresh},
            )
            assert replay.status_code == 401

            me = await client.get(
                "/api/v1/users/me",
                headers={"Authorization": f"Bearer {token}"},
            )
            assert me.status_code == 200
            assert me.json()["email"] == "ananya@example.com"

            patch = await client.patch(
                "/api/v1/users/me",
                headers={"Authorization": f"Bearer {token}"},
                json={"preferred_lang": "hi"},
            )
            assert patch.status_code == 200
            assert patch.json()["preferred_lang"] == "hi"

            forbidden = await client.get(
                "/api/v1/users/admin-check",
                headers={"Authorization": f"Bearer {token}"},
            )
            assert forbidden.status_code == 403
    finally:
        app.dependency_overrides.clear()


async def test_rbac_admin_and_guardian_linking_flow() -> None:
    users, _ = _setup_fake_db()
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            u1 = await client.post(
                "/api/v1/auth/register",
                json={
                    "full_name": "Meera Nair",
                    "email": "meera@example.com",
                    "password": "StrongPassword123!",
                },
            )
            u2 = await client.post(
                "/api/v1/auth/register",
                json={
                    "full_name": "Rajesh Nair",
                    "email": "rajesh@example.com",
                    "password": "StrongPassword123!",
                },
            )
            t1 = u1.json()["access_token"]
            t2 = u2.json()["access_token"]
            u2_id = uuid.UUID(u2.json()["user"]["id"])
            users[u2_id].role = "admin"

            admin_ok = await client.get(
                "/api/v1/users/admin-check",
                headers={"Authorization": f"Bearer {t2}"},
            )
            assert admin_ok.status_code == 200

            invite = await client.post(
                "/api/v1/guardians/invite",
                headers={"Authorization": f"Bearer {t1}"},
                json={"guardian_email": "rajesh@example.com", "can_view_live_location": True},
            )
            assert invite.status_code == 201
            link_id = invite.json()["id"]
            assert invite.json()["status"] == "PENDING"

            # Owner cannot accept their own invite
            self_accept = await client.patch(
                f"/api/v1/guardians/{link_id}/accept",
                headers={"Authorization": f"Bearer {t1}"},
            )
            assert self_accept.status_code == 403

            # Invited guardian accepts
            accept = await client.patch(
                f"/api/v1/guardians/{link_id}/accept",
                headers={"Authorization": f"Bearer {t2}"},
            )
            assert accept.status_code == 200
            assert accept.json()["status"] == "ACCEPTED"

            # Owner toggles live location permission
            perm = await client.patch(
                f"/api/v1/guardians/{link_id}/permissions",
                headers={"Authorization": f"Bearer {t1}"},
                json={"can_view_live_location": False},
            )
            assert perm.status_code == 200
            assert perm.json()["can_view_live_location"] is False

            # Owner removes guardian
            removed = await client.delete(
                f"/api/v1/guardians/{link_id}",
                headers={"Authorization": f"Bearer {t1}"},
            )
            assert removed.status_code == 204
    finally:
        app.dependency_overrides.clear()


async def test_registration_validation_and_session_refresh_rules() -> None:
    _setup_fake_db()
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            # 1) Valid registration without phone
            no_phone = await client.post(
                "/api/v1/auth/register",
                json={
                    "full_name": "Kavya Rao",
                    "email": "kavya@example.com",
                    "password": "StrongPassword123!",
                },
            )
            assert no_phone.status_code == 201
            assert no_phone.json()["user"]["phone_e164"] is None
            set_cookie = no_phone.headers.get("set-cookie", "")
            assert "abhaya_refresh_token=" in set_cookie
            assert "HttpOnly" in set_cookie

            # 2) Blank phone string is normalized to None (never 422)
            blank_phone = await client.post(
                "/api/v1/auth/register",
                json={
                    "full_name": "Neha Verma",
                    "email": "neha@example.com",
                    "phone_e164": "   ",
                    "password": "StrongPassword123!",
                },
            )
            assert blank_phone.status_code == 201
            assert blank_phone.json()["user"]["phone_e164"] is None

            # 3) Invalid email format returns 422 with field loc
            bad_email = await client.post(
                "/api/v1/auth/register",
                json={
                    "full_name": "Bad Email",
                    "email": "not-an-email",
                    "password": "StrongPassword123!",
                },
            )
            assert bad_email.status_code == 422
            assert "email" in bad_email.json()["detail"][0]["loc"]

            # 4) Invalid phone formats return 422 with phone_e164 field loc
            for bad_num in ("9876543210", "+9198765", "+910000000000"):
                bad_phone = await client.post(
                    "/api/v1/auth/register",
                    json={
                        "full_name": "Bad Phone",
                        "email": "badphone@example.com",
                        "phone_e164": bad_num,
                        "password": "StrongPassword123!",
                    },
                )
                assert bad_phone.status_code == 422
                assert "phone_e164" in bad_phone.json()["detail"][0]["loc"]

            # 5) Refresh without cookie returns 401 cleanly
            unauth_client = AsyncClient(transport=ASGITransport(app=app), base_url="http://test")
            async with unauth_client as anon:
                unauth_refresh = await anon.post("/api/v1/auth/refresh")
                assert unauth_refresh.status_code == 401
    finally:
        app.dependency_overrides.clear()
