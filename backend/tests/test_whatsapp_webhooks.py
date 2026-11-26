import hashlib
import hmac
import json
import uuid
from collections.abc import AsyncGenerator
from datetime import UTC, datetime

from httpx import ASGITransport, AsyncClient

from app.core.config import get_settings
from app.core.database import get_db
from app.main import app
from app.middleware.rate_limit import auth_rate_limiter
from app.models.guardian_link import GuardianLink
from app.models.sos import SOSEvent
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


class InMemoryWhatsAppSession:
    """Async session double supporting phone lookup and SOS workflows."""

    def __init__(self) -> None:
        self.users: dict[uuid.UUID, User] = {}
        self.events: dict[uuid.UUID, SOSEvent] = {}
        self.links: list[GuardianLink] = []

    def add(self, obj: object) -> None:
        now = datetime.now(UTC)
        if isinstance(obj, User):
            obj.id = obj.id or uuid.uuid4()
            obj.created_at = obj.created_at or now
            obj.updated_at = obj.updated_at or now
            self.users[obj.id] = obj
        elif isinstance(obj, SOSEvent):
            obj.id = obj.id or uuid.uuid4()
            obj.started_at = obj.started_at or now
            obj.user = self.users.get(obj.user_id)  # type: ignore[assignment]
            self.events[obj.id] = obj

    async def commit(self) -> None:
        return None

    async def refresh(self, obj: object) -> None:
        if isinstance(obj, SOSEvent):
            obj.user = self.users.get(obj.user_id)  # type: ignore[assignment]

    async def execute(self, stmt: object) -> _FakeResult:
        sql = str(stmt)
        params = stmt.compile().params  # type: ignore[attr-defined]
        vals = list(params.values())
        if "FROM users" in sql:
            if "users.phone_e164 =" in sql:
                return _FakeResult([u for u in self.users.values() if u.phone_e164 == vals[0]])
            if "users.email =" in sql:
                return _FakeResult([u for u in self.users.values() if u.email == vals[0]])
            if "users.id =" in sql:
                u = self.users.get(vals[0])
                return _FakeResult([u] if u else [])
        if "FROM sos_events" in sql:
            if "sos_events.id =" in sql:
                ev = self.events.get(vals[0])
                return _FakeResult([ev] if ev else [])
            return _FakeResult(
                [
                    ev
                    for ev in self.events.values()
                    if ev.user_id == vals[0] and ev.status == "ACTIVE"
                ]
            )
        return _FakeResult([])


def _sign(body: bytes, secret: str) -> str:
    digest = hmac.new(secret.encode("utf-8"), msg=body, digestmod=hashlib.sha256).hexdigest()
    return f"sha256={digest}"


async def test_whatsapp_webhook_verification_signature_and_intents() -> None:
    session = InMemoryWhatsAppSession()

    async def _override() -> AsyncGenerator[InMemoryWhatsAppSession, None]:
        yield session

    app.dependency_overrides[get_db] = _override
    auth_rate_limiter.reset()
    settings = get_settings()
    orig_secret = settings.whatsapp_app_secret
    settings.whatsapp_app_secret = "test-whatsapp-secret"

    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            # GET verification challenge
            ok_verify = await client.get(
                "/api/v1/webhooks/whatsapp",
                params={
                    "hub.mode": "subscribe",
                    "hub.verify_token": settings.whatsapp_verify_token,
                    "hub.challenge": "123456",
                },
            )
            assert ok_verify.status_code == 200
            assert ok_verify.text == "123456"

            bad_verify = await client.get(
                "/api/v1/webhooks/whatsapp",
                params={
                    "hub.mode": "subscribe",
                    "hub.verify_token": "wrong-token",
                    "hub.challenge": "123456",
                },
            )
            assert bad_verify.status_code == 403

            # Register a user with E.164 phone
            await client.post(
                "/api/v1/auth/register",
                json={
                    "full_name": "Kavya Rao",
                    "email": "kavya@example.com",
                    "phone_e164": "+919900112233",
                    "password": "StrongPassword123!",
                },
            )

            def _wa_payload(text_body: str) -> bytes:
                return json.dumps(
                    {
                        "entry": [
                            {
                                "changes": [
                                    {
                                        "value": {
                                            "messages": [
                                                {
                                                    "from": "919900112233",
                                                    "type": "text",
                                                    "text": {"body": text_body},
                                                }
                                            ]
                                        }
                                    }
                                ]
                            }
                        ]
                    }
                ).encode("utf-8")

            # Unsigned/tampered POST rejected with 403
            sos_body = _wa_payload("SOS")
            unsigned = await client.post("/api/v1/webhooks/whatsapp", content=sos_body)
            assert unsigned.status_code == 403

            # Valid signed SOS triggers WHATSAPP SOS event
            signed_sos = await client.post(
                "/api/v1/webhooks/whatsapp",
                content=sos_body,
                headers={"X-Hub-Signature-256": _sign(sos_body, "test-whatsapp-secret")},
            )
            assert signed_sos.status_code == 200
            assert signed_sos.json()["outcomes"][0]["intent"] == "SOS"
            assert len(session.events) == 1

            # Valid signed SAFE cancels active SOS
            safe_body = _wa_payload("SAFE")
            signed_safe = await client.post(
                "/api/v1/webhooks/whatsapp",
                content=safe_body,
                headers={"X-Hub-Signature-256": _sign(safe_body, "test-whatsapp-secret")},
            )
            assert signed_safe.status_code == 200
            assert signed_safe.json()["outcomes"][0]["intent"] == "CHECK_IN"
            assert next(iter(session.events.values())).status == "CANCELLED"

            # Valid signed legal query routes to grounded RAG
            rag_body = _wa_payload("What is Zero FIR?")
            signed_rag = await client.post(
                "/api/v1/webhooks/whatsapp",
                content=rag_body,
                headers={"X-Hub-Signature-256": _sign(rag_body, "test-whatsapp-secret")},
            )
            assert signed_rag.status_code == 200
            assert signed_rag.json()["outcomes"][0]["intent"] == "LEGAL_QUERY"
            assert signed_rag.json()["outcomes"][0]["grounded"] is True
    finally:
        settings.whatsapp_app_secret = orig_secret
        app.dependency_overrides.clear()
