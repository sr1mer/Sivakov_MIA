import uuid

from pydantic import BaseModel

from app.modules.auth.models import UserRole


class LoginRequest(BaseModel):
    email: str
    password: str


class LoginResponse(BaseModel):
    """Відповідь на логін: або повні токени, або запит 2FA."""
    access_token: str | None = None
    refresh_token: str | None = None
    token_type: str = "bearer"
    expires_in: int = 900
    requires_2fa: bool = False
    temp_token: str | None = None


class RefreshRequest(BaseModel):
    refresh_token: str


class RefreshResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int = 900


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    expires_in: int = 900


class UserResponse(BaseModel):
    id: uuid.UUID
    email: str
    full_name: str
    role: UserRole
    unit_id: uuid.UUID | None
    is_active: bool
    totp_enabled: bool = False

    model_config = {"from_attributes": True}


# --- 2FA schemas ---

class TwoFAVerifyRequest(BaseModel):
    temp_token: str
    totp_code: str


class TwoFASetupResponse(BaseModel):
    secret: str
    qr_uri: str


class TwoFAEnableRequest(BaseModel):
    totp_code: str


class TwoFAEnableResponse(BaseModel):
    enabled: bool
    message: str


class TwoFADisableRequest(BaseModel):
    password: str


class TwoFADisableResponse(BaseModel):
    enabled: bool
