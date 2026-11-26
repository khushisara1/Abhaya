import hashlib
import hmac
import logging

import httpx

from app.core.config import get_settings

logger = logging.getLogger(__name__)


def verify_whatsapp_signature(
    raw_body: bytes,
    signature_header: str | None,
    app_secret: str | None,
) -> bool:
    """Verify Meta X-Hub-Signature-256 HMAC-SHA256 webhook signature."""
    if not app_secret or not signature_header:
        return False
    if not signature_header.startswith("sha256="):
        return False

    expected_sig = hmac.new(
        app_secret.encode("utf-8"),
        msg=raw_body,
        digestmod=hashlib.sha256,
    ).hexdigest()
    provided_sig = signature_header.removeprefix("sha256=").strip()
    return hmac.compare_digest(expected_sig, provided_sig)


async def send_whatsapp_text(to_e164: str, body: str) -> dict[str, object]:
    """Send an outbound WhatsApp text message via Meta Cloud API when configured."""
    settings = get_settings()
    if not settings.whatsapp_access_token or not settings.whatsapp_phone_number_id:
        logger.info("WhatsApp credentials not configured; skipping live send to %s", to_e164[-4:])
        return {"status": "unconfigured", "sent": False}

    url = (
        f"https://graph.facebook.com/v20.0/"
        f"{settings.whatsapp_phone_number_id}/messages"
    )
    headers = {
        "Authorization": f"Bearer {settings.whatsapp_access_token}",
        "Content-Type": "application/json",
    }
    payload = {
        "messaging_product": "whatsapp",
        "to": to_e164.lstrip("+"),
        "type": "text",
        "text": {"body": body[:4096]},
    }

    try:
        async with httpx.AsyncClient(timeout=6.0) as client:
            resp = await client.post(url, headers=headers, json=payload)
            resp.raise_for_status()
            return {"status": "sent", "sent": True}
    except Exception as exc:
        logger.warning("Failed sending WhatsApp message: %s", exc)
        return {"status": "failed", "sent": False, "error": str(exc)}
