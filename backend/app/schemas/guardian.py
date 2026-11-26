import uuid
from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr


class GuardianInviteRequest(BaseModel):
    guardian_email: EmailStr
    can_view_live_location: bool = True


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
