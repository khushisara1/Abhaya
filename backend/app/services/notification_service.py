import asyncio
import logging
import uuid
from dataclasses import dataclass

from app.integrations.whatsapp_client import send_whatsapp_text

logger = logging.getLogger(__name__)


@dataclass
class GuardianAlertTarget:
    guardian_user_id: uuid.UUID
    guardian_email: str
    guardian_phone: str | None
    can_view_live_location: bool


class NotificationService:
    """Multi-channel guardian notification dispatcher with idempotent bounded retries."""

    def __init__(self, max_retries: int = 3) -> None:
        self.max_retries = max_retries
        self.dispatched_records: list[dict[str, object]] = []
        self._sent_idempotency_keys: set[str] = set()

    def reset(self) -> None:
        """Clear recorded dispatches and idempotency keys (used in tests)."""
        self.dispatched_records.clear()
        self._sent_idempotency_keys.clear()

    async def dispatch_sos_alerts(
        self,
        sos_id: uuid.UUID,
        protected_user_name: str,
        targets: list[GuardianAlertTarget],
        trigger_type: str,
    ) -> list[dict[str, object]]:
        """Dispatch SOS alerts to all accepted guardians with bounded idempotent retries."""
        results: list[dict[str, object]] = []
        for target in targets:
            record = await self._send_with_retry(
                sos_id=sos_id,
                protected_user_name=protected_user_name,
                target=target,
                trigger_type=trigger_type,
            )
            results.append(record)
            self.dispatched_records.append(record)
        return results

    @staticmethod
    def summarize_results(
        total_guardians: int,
        records: list[dict[str, object]],
    ) -> dict[str, object]:
        """Summarize per-guardian delivery outcomes for UI/API visibility."""
        return {
            "total_guardians": total_guardians,
            "whatsapp_sent": sum(1 for r in records if r.get("whatsapp_status") == "sent"),
            "whatsapp_failed": sum(1 for r in records if r.get("whatsapp_status") == "failed"),
            "whatsapp_unconfigured": sum(
                1 for r in records if r.get("whatsapp_status") == "unconfigured"
            ),
            "whatsapp_skipped_no_phone": sum(
                1 for r in records if r.get("whatsapp_status") == "skipped_no_phone"
            ),
        }

    async def _send_with_retry(
        self,
        sos_id: uuid.UUID,
        protected_user_name: str,
        target: GuardianAlertTarget,
        trigger_type: str,
    ) -> dict[str, object]:
        logger.info(
            "SOS dashboard alert ready: sos_id=%s user=%s trigger=%s guardian_id=%s",
            sos_id,
            protected_user_name,
            trigger_type,
            target.guardian_user_id,
        )

        idempotency_key = f"sos:{sos_id}:guardian:{target.guardian_user_id}:whatsapp"
        if not target.guardian_phone:
            return {
                "sos_id": str(sos_id),
                "guardian_user_id": str(target.guardian_user_id),
                "channel": "dashboard_ws",
                "dashboard_status": "dispatched",
                "whatsapp_status": "skipped_no_phone",
                "status": "skipped_no_phone",
                "sent": False,
                "attempts": 0,
                "idempotency_key": idempotency_key,
            }

        if idempotency_key in self._sent_idempotency_keys:
            return {
                "sos_id": str(sos_id),
                "guardian_user_id": str(target.guardian_user_id),
                "channel": "whatsapp",
                "dashboard_status": "dispatched",
                "whatsapp_status": "sent",
                "status": "sent",
                "sent": True,
                "attempts": 0,
                "idempotent_skip": True,
                "idempotency_key": idempotency_key,
            }

        message_body = (
            f"ABHAYA EMERGENCY ALERT: {protected_user_name} triggered a "
            f"{trigger_type} SOS (ID: {sos_id}). Open your ABHAYA Guardian Dashboard "
            "to view live status."
        )

        last_error: str | None = None
        attempts_used = 0
        for attempt in range(1, self.max_retries + 1):
            attempts_used = attempt
            try:
                wa_result = await send_whatsapp_text(target.guardian_phone, message_body)
            except Exception as exc:
                wa_result = {"status": "failed", "sent": False, "error": str(exc)}

            wa_status = str(wa_result.get("status", "failed"))
            wa_sent = bool(wa_result.get("sent", False))

            if wa_sent and wa_status == "sent":
                self._sent_idempotency_keys.add(idempotency_key)
                return {
                    "sos_id": str(sos_id),
                    "guardian_user_id": str(target.guardian_user_id),
                    "channel": "whatsapp",
                    "dashboard_status": "dispatched",
                    "whatsapp_status": "sent",
                    "status": "sent",
                    "sent": True,
                    "attempts": attempt,
                    "idempotency_key": idempotency_key,
                }

            if wa_status == "unconfigured":
                return {
                    "sos_id": str(sos_id),
                    "guardian_user_id": str(target.guardian_user_id),
                    "channel": "whatsapp",
                    "dashboard_status": "dispatched",
                    "whatsapp_status": "unconfigured",
                    "status": "unconfigured",
                    "sent": False,
                    "attempts": attempt,
                    "idempotency_key": idempotency_key,
                }

            last_error = str(wa_result.get("error") or "WhatsApp delivery failed")
            logger.warning(
                "WhatsApp attempt %s/%s failed for guardian=%s: %s",
                attempt,
                self.max_retries,
                target.guardian_user_id,
                last_error,
            )
            if attempt < self.max_retries:
                await asyncio.sleep(0.05 * attempt)

        return {
            "sos_id": str(sos_id),
            "guardian_user_id": str(target.guardian_user_id),
            "channel": "whatsapp",
            "dashboard_status": "dispatched",
            "whatsapp_status": "failed",
            "status": "failed",
            "sent": False,
            "attempts": attempts_used,
            "error": last_error,
            "idempotency_key": idempotency_key,
        }


notification_service = NotificationService()
