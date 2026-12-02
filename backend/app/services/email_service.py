import hashlib
import hmac
import logging
import secrets
import uuid
from datetime import UTC, datetime, timedelta

import httpx

from app.core.config import get_settings

logger = logging.getLogger(__name__)

_OTP_TTL = timedelta(minutes=10)
_PENDING_OTPS: dict[uuid.UUID, tuple[str, datetime]] = {}


def _hash_otp(user_id: uuid.UUID, code: str) -> str:
    secret = get_settings().jwt_secret_key.encode()
    payload = f"{user_id}:{code}".encode()
    return hmac.new(secret, payload, hashlib.sha256).hexdigest()


def generate_and_store_otp(user_id: uuid.UUID) -> str:
    """Generate a 6-digit OTP, store its salted HMAC hash with 10m TTL, and return the code."""
    code = f"{secrets.randbelow(900000) + 100000}"
    expires_at = datetime.now(UTC) + _OTP_TTL
    _PENDING_OTPS[user_id] = (_hash_otp(user_id, code), expires_at)
    return code


def verify_otp(user_id: uuid.UUID, code: str) -> bool:
    """Verify a 6-digit OTP for a user and clear it if valid."""
    entry = _PENDING_OTPS.get(user_id)
    if not entry:
        return False
    stored_hash, expires_at = entry
    if datetime.now(UTC) > expires_at:
        _PENDING_OTPS.pop(user_id, None)
        return False
    candidate_hash = _hash_otp(user_id, code.strip())
    if not hmac.compare_digest(stored_hash, candidate_hash):
        return False
    _PENDING_OTPS.pop(user_id, None)
    return True


async def send_verification_email(to_email: str, full_name: str, code: str) -> str:
    """Send verification OTP via Brevo or Resend when configured; otherwise log in dev mode."""
    settings = get_settings()
    subject = "Verify your ABHAYA email address"
    text_body = (
        f"Hi {full_name},\n\n"
        f"Your ABHAYA email verification code is: {code}\n"
        "This code expires in 10 minutes.\n\n"
        "If you did not request this, you can safely ignore this email."
    )

    if settings.brevo_api_key:
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.post(
                "https://api.brevo.com/v3/smtp/email",
                headers={
                    "api-key": settings.brevo_api_key,
                    "Content-Type": "application/json",
                },
                json={
                    "sender": {
                        "name": "ABHAYA Safety",
                        "email": settings.email_from.split("<")[-1].rstrip(">"),
                    },
                    "to": [{"email": to_email, "name": full_name}],
                    "subject": subject,
                    "textContent": text_body,
                },
            )
            resp.raise_for_status()
        return "brevo"

    if settings.resend_api_key:
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.post(
                "https://api.resend.com/emails",
                headers={
                    "Authorization": f"Bearer {settings.resend_api_key}",
                    "Content-Type": "application/json",
                },
                json={
                    "from": settings.email_from,
                    "to": [to_email],
                    "subject": subject,
                    "text": text_body,
                },
            )
            resp.raise_for_status()
        return "resend"

    logger.info("Email provider not configured; verification OTP for %s is %s", to_email, code)
    return "dev"
