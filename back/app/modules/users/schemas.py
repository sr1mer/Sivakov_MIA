import uuid
from datetime import datetime

from pydantic import BaseModel, EmailStr, field_validator

from app.modules.auth.models import UserRole


class UserCreate(BaseModel):
    email: EmailStr
    password: str
    full_name: str
    role: UserRole
    unit_id: uuid.UUID | None = None

    @field_validator("password")
    @classmethod
    def password_min_length(cls, v: str) -> str:
        if len(v) < 8:
            raise ValueError("Пароль має бути не менше 8 символів")
        return v

    @field_validator("unit_id")
    @classmethod
    def unit_required_for_officer(cls, v: uuid.UUID | None, info) -> uuid.UUID | None:
        role = info.data.get("role")
        if role == UserRole.unit_officer and v is None:
            raise ValueError("unit_id є обов'язковим для unit_officer")
        return v


class UserUpdate(BaseModel):
    full_name: str | None = None
    is_active: bool | None = None
    unit_id: uuid.UUID | None = None


class UserResponse(BaseModel):
    id: uuid.UUID
    email: str
    full_name: str
    role: UserRole
    unit_id: uuid.UUID | None
    unit_name: str | None = None
    is_active: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class UserListResponse(BaseModel):
    items: list[UserResponse]
    total: int
    page: int
    page_size: int
