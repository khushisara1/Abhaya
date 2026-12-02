import uuid
from datetime import UTC, datetime, timedelta
from typing import Any

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerifyMismatchError
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.models.revoked_token import RevokedToken

_password_hasher = PasswordHasher()
_revoked_jtis: set[str] = set()


def hash_password(password: str) -> str:
    """Hash a plaintext password using Argon2id."""
    return _password_hasher.hash(password)


def verify_password(password: str, password_hash: str) -> bool:
    """Verify a plaintext password against its Argon2id hash."""
    try:
        return _password_hasher.verify(password_hash, password)
    except (VerifyMismatchError, InvalidHashError):
        return False


def create_access_token(subject: str, role: str) -> str:
    """Create a short-lived signed JWT access token."""
    settings = get_settings()
    now = datetime.now(UTC)
    payload: dict[str, Any] = {
        "sub": subject,
        "role": role,
        "type": "access",
        "iat": now,
        "exp": now + timedelta(minutes=settings.access_token_expire_minutes),
    }
    return jwt.encode(payload, settings.jwt_secret_key, algorithm=settings.jwt_algorithm)


def create_refresh_token(subject: str) -> str:
    """Create a signed JWT refresh token with a unique JTI for rotation/revocation."""
    settings = get_settings()
    now = datetime.now(UTC)
    payload: dict[str, Any] = {
        "sub": subject,
        "type": "refresh",
        "jti": str(uuid.uuid4()),
        "iat": now,
        "exp": now + timedelta(days=settings.refresh_token_expire_days),
    }
    return jwt.encode(payload, settings.jwt_secret_key, algorithm=settings.jwt_algorithm)


def decode_token(token: str, expected_type: str) -> dict[str, Any]:
    """Decode and validate a JWT token, checking type and revocation."""
    settings = get_settings()
    payload = jwt.decode(
        token,
        settings.jwt_secret_key,
        algorithms=[settings.jwt_algorithm],
    )
    if payload.get("type") != expected_type:
        raise jwt.InvalidTokenError("Unexpected token type")
    jti = payload.get("jti")
    if expected_type == "refresh" and jti and jti in _revoked_jtis:
        raise jwt.InvalidTokenError("Token has been revoked")
    return payload


def revoke_refresh_token(token: str) -> None:
    """Revoke a refresh token's JTI in memory so it cannot be reused."""
    try:
        payload = decode_token(token, expected_type="refresh")
        jti = payload.get("jti")
        if jti:
            _revoked_jtis.add(str(jti))
    except jwt.PyJWTError:
        pass


def clear_revoked_token_cache() -> None:
    """Clear the in-memory JTI cache (used in tests to simulate restart)."""
    _revoked_jtis.clear()


async def is_jti_revoked(db: AsyncSession, jti: str) -> bool:
    """Check both in-memory cache and persisted DB revocations."""
    if jti in _revoked_jtis:
        return True
    result = await db.execute(select(RevokedToken).where(RevokedToken.jti == jti))
    row = result.scalar_one_or_none()
    if row is not None:
        _revoked_jtis.add(jti)
        return True
    return False


async def persist_revoked_refresh_token(db: AsyncSession, token: str) -> None:
    """Revoke a refresh token in memory and persist its JTI to the database."""
    try:
        payload = decode_token(token, expected_type="refresh")
    except jwt.PyJWTError:
        return
    jti = payload.get("jti")
    if not jti:
        return
    jti_str = str(jti)
    _revoked_jtis.add(jti_str)

    existing = await db.execute(select(RevokedToken).where(RevokedToken.jti == jti_str))
    if existing.scalar_one_or_none() is not None:
        return

    exp_raw = payload.get("exp")
    expires_at = (
        datetime.fromtimestamp(int(exp_raw), tz=UTC)
        if isinstance(exp_raw, (int, float))
        else datetime.now(UTC) + timedelta(days=get_settings().refresh_token_expire_days)
    )
    db.add(RevokedToken(jti=jti_str, expires_at=expires_at))
    await db.commit()
