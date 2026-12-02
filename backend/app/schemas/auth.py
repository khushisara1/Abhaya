import re
import uuid
from datetime import datetime

import phonenumbers
from email_validator import EmailNotValidError, validate_email
from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

E164_PATTERN = r"^\+[1-9]\d{7,14}$"
_E164_RE = re.compile(E164_PATTERN)


def normalize_and_validate_email(value: str) -> str:
    """Validate email syntax/domain format and return normalized address."""
    try:
        info = validate_email(value.strip(), check_deliverability=False)
    except EmailNotValidError as exc:
        raise ValueError(str(exc)) from exc
    return info.normalized


def normalize_and_validate_phone_e164(value: str | None) -> str | None:
    """Normalize blank phone values to None and validate strict E.164 numbers."""
    if value is None:
        return None
    cleaned = value.strip()
    if not cleaned:
        return None
    if not _E164_RE.match(cleaned):
        raise ValueError(
            "Phone number must be in E.164 format with country code (e.g. +919876543210)."
        )
    try:
        parsed = phonenumbers.parse(cleaned, None)
    except phonenumbers.NumberParseException as exc:
        raise ValueError(
            "Invalid phone number format. Include country code (e.g. +919876543210)."
        ) from exc
    if not phonenumbers.is_valid_number(parsed):
        raise ValueError("Phone number is not valid for the selected country code.")
    return phonenumbers.format_number(parsed, phonenumbers.PhoneNumberFormat.E164)


class RegisterRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)
    email: str = Field(min_length=3, max_length=255)
    phone_e164: str | None = Field(default=None, max_length=20)
    password: str = Field(min_length=8, max_length=128)
    preferred_lang: str = Field(default="en", min_length=2, max_length=16)

    @field_validator("email")
    @classmethod
    def _validate_email(cls, value: str) -> str:
        return normalize_and_validate_email(value)

    @field_validator("phone_e164", mode="before")
    @classmethod
    def _validate_phone(cls, value: str | None) -> str | None:
        return normalize_and_validate_phone_e164(value)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class RefreshRequest(BaseModel):
    refresh_token: str | None = None


class UserSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    full_name: str
    email: EmailStr
    phone_e164: str | None
    role: str
    preferred_lang: str
    is_active: bool
    created_at: datetime


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserSummary
