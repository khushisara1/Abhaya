import hashlib
import hmac
import logging

import httpx

from app.core.config import get_settings

logger = logging.getLogger(__name__)

# Meta Cloud API error codes indicating 24-hour customer service window or template restrictions
_WINDOW_OR_CONSENT_ERROR_CODES = {131047, 131026, 470}
_TEMPLATE_ERROR_CODES = {132000, 132001, 132005, 132007, 132012}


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


def _classify_meta_error(status_code: int, body: dict[str, object]) -> str:
    err_obj = body.get("error")
    if isinstance(err_obj, dict):
        code = err_obj.get("code")
        if isinstance(code, int):
            if code in _WINDOW_OR_CONSENT_ERROR_CODES:
                return "consent_or_window_required"
            if code in _TEMPLATE_ERROR_CODES:
                return "template_required"
    if status_code == 401 or status_code == 403:
        return "unauthorized"
    return "failed"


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
            if resp.status_code >= 400:
                err_body = resp.json() if resp.content else {}
                failure_status = _classify_meta_error(
                    resp.status_code, err_body if isinstance(err_body, dict) else {}
                )
                logger.warning(
                    "WhatsApp API rejected message status=%s classification=%s",
                    resp.status_code,
                    failure_status,
                )
                return {
                    "status": failure_status,
                    "sent": False,
                    "http_status": resp.status_code,
                }
            return {"status": "sent", "sent": True}
    except Exception as exc:
        logger.warning("Failed sending WhatsApp message: %s", exc)
        return {"status": "failed", "sent": False, "error": str(exc)}
