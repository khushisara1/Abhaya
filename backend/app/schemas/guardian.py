import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr, field_validator

from app.schemas.auth import validate_deliverable_email


class GuardianInviteRequest(BaseModel):
    guardian_email: str
    can_view_live_location: bool = True

    @field_validator("guardian_email")
    @classmethod
    def _validate_guardian_email(cls, v: str) -> str:
        return validate_deliverable_email(v)


class GuardianPermissionUpdateRequest(BaseModel):
    can_view_live_location: bool


class GuardianUserInfo(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    full_name: str
    email: EmailStr
    phone_e164: str | None


class GuardianLinkResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    user_id: uuid.UUID
    guardian_user_id: uuid.UUID
    status: str
    can_view_live_location: bool
    created_at: datetime
    user: GuardianUserInfo | None = None
    guardian_user: GuardianUserInfo | None = None


class GuardianListResponse(BaseModel):
    my_guardians: list[GuardianLinkResponse]
    protecting_users: list[GuardianLinkResponse]
