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
    """Multi-channel guardian notification dispatcher with bounded retries."""

    def __init__(self, max_retries: int = 3) -> None:
        self.max_retries = max_retries
        self.dispatched_records: list[dict[str, object]] = []

    async def dispatch_sos_alerts(
        self,
        sos_id: uuid.UUID,
        protected_user_name: str,
        targets: list[GuardianAlertTarget],
        trigger_type: str,
    ) -> list[dict[str, object]]:
        """Dispatch SOS alerts to all accepted guardians with retry handling."""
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

    async def _send_with_retry(
        self,
        sos_id: uuid.UUID,
        protected_user_name: str,
        target: GuardianAlertTarget,
        trigger_type: str,
    ) -> dict[str, object]:
        last_error: str | None = None
        for attempt in range(1, self.max_retries + 1):
            try:
                await self._deliver_in_app_and_log(
                    sos_id=sos_id,
                    protected_user_name=protected_user_name,
                    target=target,
                    trigger_type=trigger_type,
                )
                return {
                    "sos_id": str(sos_id),
                    "guardian_user_id": str(target.guardian_user_id),
                    "channel": "dashboard_ws",
                    "status": "dispatched",
                    "attempts": attempt,
                }
            except Exception as exc:
                last_error = str(exc)
                logger.warning(
                    "Notification attempt %s failed for guardian=%s: %s",
                    attempt,
                    target.guardian_user_id,
                    exc,
                )
                if attempt < self.max_retries:
                    await asyncio.sleep(0.05 * attempt)

        return {
            "sos_id": str(sos_id),
            "guardian_user_id": str(target.guardian_user_id),
            "channel": "dashboard_ws",
            "status": "failed",
            "error": last_error,
        }

    async def _deliver_in_app_and_log(
        self,
        sos_id: uuid.UUID,
        protected_user_name: str,
        target: GuardianAlertTarget,
        trigger_type: str,
    ) -> None:
        logger.info(
            "SOS alert dispatched: sos_id=%s user=%s trigger=%s guardian_id=%s",
            sos_id,
            protected_user_name,
            trigger_type,
            target.guardian_user_id,
        )
        if target.guardian_phone:
            await send_whatsapp_text(
                target.guardian_phone,
                (
                    f"ABHAYA EMERGENCY ALERT: {protected_user_name} triggered a "
                    f"{trigger_type} SOS (ID: {sos_id}). Open your ABHAYA Guardian Dashboard "
                    "to view live status."
                ),
            )


notification_service = NotificationService()
