from pydantic import BaseModel, Field, field_validator

from app.schemas.auth import normalize_and_validate_phone_e164


class UserUpdateRequest(BaseModel):
    full_name: str | None = Field(default=None, min_length=2, max_length=120)
    phone_e164: str | None = Field(default=None, max_length=20)
    preferred_lang: str | None = Field(default=None, min_length=2, max_length=16)

    @field_validator("phone_e164", mode="before")
    @classmethod
    def _validate_phone(cls, value: str | None) -> str | None:
        return normalize_and_validate_phone_e164(value)
