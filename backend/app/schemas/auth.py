import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field

E164_PATTERN = r"^\+[1-9]\d{7,14}$"


class RegisterRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    phone_e164: str | None = Field(default=None, pattern=E164_PATTERN)
    password: str = Field(min_length=8, max_length=128)
    preferred_lang: str = Field(default="en", min_length=2, max_length=16)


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
