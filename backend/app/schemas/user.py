from pydantic import BaseModel, Field

from app.schemas.auth import E164_PATTERN


class UserUpdateRequest(BaseModel):
    full_name: str | None = Field(default=None, min_length=2, max_length=120)
    phone_e164: str | None = Field(default=None, pattern=E164_PATTERN)
    preferred_lang: str | None = Field(default=None, min_length=2, max_length=16)
