import uuid
from datetime import datetime

import phonenumbers
from email_validator import EmailNotValidError, validate_email
from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

from app.core.config import get_settings


def validate_phone_e164(value: str | None) -> str | None:
    """Validate and normalize a phone number to E.164 using phonenumbers."""
    if value is None:
        return None
    cleaned = value.strip()
    if not cleaned:
        return None
    try:
        parsed = phonenumbers.parse(cleaned, None)
    except phonenumbers.NumberParseException as exc:
        raise ValueError(
            "Invalid phone number format. Include country code (e.g. +919876543210)."
        ) from exc
    if not phonenumbers.is_valid_number(parsed):
        raise ValueError("Phone number is not valid for the selected country code.")
    return phonenumbers.format_number(parsed, phonenumbers.PhoneNumberFormat.E164)


def validate_deliverable_email(value: str) -> str:
    """Validate email syntax and domain deliverability, returning normalized email."""
    check_deliverability = get_settings().email_check_deliverability
    try:
        info = validate_email(value.strip(), check_deliverability=check_deliverability)
    except EmailNotValidError as exc:
        raise ValueError(str(exc)) from exc
    return info.normalized


class RegisterRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)
    email: str = Field(min_length=3, max_length=255)
    phone_e164: str | None = Field(default=None, max_length=20)
    password: str = Field(min_length=8, max_length=128)
    preferred_lang: str = Field(default="en", min_length=2, max_length=16)

    @field_validator("email")
    @classmethod
    def _validate_email(cls, v: str) -> str:
        return validate_deliverable_email(v)

    @field_validator("phone_e164")
    @classmethod
    def _validate_phone(cls, v: str | None) -> str | None:
        return validate_phone_e164(v)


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
    is_email_verified: bool = False
    created_at: datetime


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserSummary


class SendEmailVerificationResponse(BaseModel):
    message: str
    already_verified: bool = False
    delivery_mode: str = "email"
    dev_code: str | None = None


class VerifyEmailRequest(BaseModel):
    code: str = Field(min_length=6, max_length=6, pattern=r"^\d{6}$")
