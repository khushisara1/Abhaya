import logging
import re

from sqlalchemy.ext.asyncio import AsyncSession

from app.integrations.whatsapp_client import send_whatsapp_text
from app.repositories.sos_repository import SOSRepository
from app.repositories.user_repository import UserRepository
from app.schemas.sos import SOSCreateRequest
from app.services.chatbot_service import ChatbotService
from app.services.sos_service import SOSService

logger = logging.getLogger(__name__)

SOS_KEYWORDS = {"sos", "help", "emergency", "bachao", "मदद", "बचाओ"}
SAFE_KEYWORDS = {"safe", "i am safe", "im safe", "check in", "check-in", "ok", "सुरक्षित"}


def _detect_language(text: str) -> str:
    if re.search(r"[\u0900-\u097F]", text):
        return "hi"
    return "en"


class WhatsAppService:
    """Process verified inbound WhatsApp messages and route safety intents."""

    def __init__(self, db: AsyncSession) -> None:
        self.db = db
        self.user_repo = UserRepository(db)
        self.sos_service = SOSService(db)
        self.sos_repo = SOSRepository(db)

    async def handle_webhook_payload(self, payload: dict[str, object]) -> list[dict[str, object]]:
        """Extract messages from Meta Cloud API webhook payload and handle intents."""
        outcomes: list[dict[str, object]] = []
        entries = payload.get("entry")
        if not isinstance(entries, list):
            return outcomes

        for entry in entries:
            if not isinstance(entry, dict):
                continue
            changes = entry.get("changes")
            if not isinstance(changes, list):
                continue
            for change in changes:
                if not isinstance(change, dict):
                    continue
                value = change.get("value")
                if not isinstance(value, dict):
                    continue
                messages = value.get("messages")
                if not isinstance(messages, list):
                    continue
                for msg in messages:
                    if isinstance(msg, dict):
                        outcomes.append(await self._process_message(msg))
        return outcomes

    async def _process_message(self, msg: dict[str, object]) -> dict[str, object]:
        raw_from = str(msg.get("from", "")).strip()
        phone_e164 = raw_from if raw_from.startswith("+") else f"+{raw_from}"
        msg_type = str(msg.get("type", "text"))

        text_body = ""
        if msg_type == "text" and isinstance(msg.get("text"), dict):
            text_body = str(msg["text"].get("body", "")).strip()

        lat: float | None = None
        lng: float | None = None
        if msg_type == "location" and isinstance(msg.get("location"), dict):
            lat = msg["location"].get("latitude")  # type: ignore[assignment]
            lng = msg["location"].get("longitude")  # type: ignore[assignment]

        user = await self.user_repo.get_by_phone(phone_e164)
        if not user or not user.is_active:
            reply = (
                "Your phone number is not linked to an active ABHAYA account. "
                "Register and add your phone number in ABHAYA to use WhatsApp safety tools. "
                "For immediate danger in India, dial 112."
            )
            await send_whatsapp_text(phone_e164, reply)
            return {"intent": "UNLINKED_USER", "reply": reply}

        lowered = text_body.lower().strip()
        if msg_type == "location" or lowered in SOS_KEYWORDS or lowered.startswith("sos "):
            event = await self.sos_service.trigger_sos(
                user,
                SOSCreateRequest(
                    trigger_type="WHATSAPP",
                    latitude=lat,
                    longitude=lng,
                    notes=text_body or "Triggered via WhatsApp",
                ),
            )
            reply = (
                f"ABHAYA SOS activated (ID: {event.id}). "
                "Your trusted guardians have been alerted. Reply SAFE to cancel."
            )
            await send_whatsapp_text(phone_e164, reply)
            return {"intent": "SOS", "sos_id": str(event.id), "reply": reply}

        if lowered in SAFE_KEYWORDS:
            active = await self.sos_repo.get_active_for_user(user.id)
            if active:
                await self.sos_service.cancel_sos(user, active.id)
                reply = "SOS cancelled. Your guardians have been notified that you are safe."
            else:
                reply = "Check-in recorded: You are marked safe on ABHAYA."
            await send_whatsapp_text(phone_e164, reply)
            return {"intent": "CHECK_IN", "reply": reply}

        lang = _detect_language(text_body) if text_body else user.preferred_lang
        rag_res = await ChatbotService().answer_query(text_body or "emergency helpline", lang)
        reply = f"{rag_res.answer}\n\n{rag_res.disclaimer}"
        await send_whatsapp_text(phone_e164, reply)
        return {"intent": "LEGAL_QUERY", "grounded": rag_res.grounded, "reply": reply}
