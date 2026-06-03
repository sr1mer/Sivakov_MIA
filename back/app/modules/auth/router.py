import uuid

from fastapi import APIRouter, Depends, HTTPException, Request
from jose import JWTError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.dependencies import get_current_user
from app.core.rate_limit import limiter
from app.core.security import (
    create_2fa_pending_token,
    create_access_token,
    create_refresh_token,
    decode_token,
    generate_totp_secret,
    get_totp_uri,
    verify_password,
    verify_totp,
)
from app.modules.auth.models import User
from app.modules.auth.schemas import (
    LoginRequest,
    LoginResponse,
    RefreshRequest,
    RefreshResponse,
    TokenResponse,
    TwoFADisableRequest,
    TwoFADisableResponse,
    TwoFAEnableRequest,
    TwoFAEnableResponse,
    TwoFASetupResponse,
    TwoFAVerifyRequest,
    UserResponse,
)
from app.modules.auth.service import authenticate_user

router = APIRouter(prefix="/auth", tags=["auth"])


@router.post("/login", response_model=LoginResponse)
@limiter.limit("10/minute")
async def login(
    request: Request,
    body: LoginRequest,
    db: AsyncSession = Depends(get_db),
):
    user = await authenticate_user(db, body.email, body.password)
    if not user:
        raise HTTPException(status_code=401, detail="Невірний email або пароль")

    if user.totp_enabled:
        return LoginResponse(
            requires_2fa=True,
            temp_token=create_2fa_pending_token(str(user.id)),
        )

    return LoginResponse(
        access_token=create_access_token(str(user.id)),
        refresh_token=create_refresh_token(str(user.id)),
    )


@router.post("/2fa/verify", response_model=TokenResponse)
@limiter.limit("5/minute")
async def verify_2fa(
    request: Request,
    body: TwoFAVerifyRequest,
    db: AsyncSession = Depends(get_db),
):
    try:
        payload = decode_token(body.temp_token)
        sub: str = payload.get("sub", "")
        if not sub.startswith("2fa_pending:"):
            raise ValueError("not a 2fa_pending token")
        user_id = uuid.UUID(sub.removeprefix("2fa_pending:"))
    except (JWTError, ValueError):
        raise HTTPException(status_code=401, detail="Недійсний або прострочений тимчасовий токен")

    user = await db.get(User, user_id)
    if not user or not user.is_active:
        raise HTTPException(status_code=401, detail="Користувача не знайдено")

    if not user.totp_secret or not verify_totp(user.totp_secret, body.totp_code):
        raise HTTPException(status_code=422, detail="Невірний код підтвердження")

    return TokenResponse(
        access_token=create_access_token(str(user.id)),
        refresh_token=create_refresh_token(str(user.id)),
    )


@router.post("/2fa/setup", response_model=TwoFASetupResponse)
async def setup_2fa(
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    secret = generate_totp_secret()
    current_user.totp_secret = secret
    await db.commit()

    return TwoFASetupResponse(
        secret=secret,
        qr_uri=get_totp_uri(secret, current_user.email),
    )


@router.post("/2fa/enable", response_model=TwoFAEnableResponse)
async def enable_2fa(
    body: TwoFAEnableRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if not current_user.totp_secret:
        raise HTTPException(status_code=400, detail="Спочатку налаштуйте 2FA через /auth/2fa/setup")

    if not verify_totp(current_user.totp_secret, body.totp_code):
        raise HTTPException(status_code=422, detail="Невірний код підтвердження")

    current_user.totp_enabled = True
    await db.commit()

    return TwoFAEnableResponse(
        enabled=True,
        message="Двофакторну автентифікацію увімкнено",
    )


@router.post("/2fa/disable", response_model=TwoFADisableResponse)
async def disable_2fa(
    body: TwoFADisableRequest,
    db: AsyncSession = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    if not verify_password(body.password, current_user.password_hash):
        raise HTTPException(status_code=401, detail="Невірний пароль")

    current_user.totp_enabled = False
    current_user.totp_secret = None
    await db.commit()

    return TwoFADisableResponse(enabled=False)


@router.post("/refresh", response_model=RefreshResponse)
async def refresh(body: RefreshRequest, db: AsyncSession = Depends(get_db)):
    try:
        payload = decode_token(body.refresh_token)
        sub: str = payload.get("sub", "")
        if not sub.startswith("refresh:"):
            raise ValueError("not a refresh token")
        user_id = uuid.UUID(sub.removeprefix("refresh:"))
    except (JWTError, ValueError):
        raise HTTPException(status_code=401, detail="Недійсний refresh token")

    user = await db.get(User, user_id)
    if not user or not user.is_active:
        raise HTTPException(status_code=401, detail="Користувача не знайдено")

    return RefreshResponse(access_token=create_access_token(str(user.id)))


@router.get("/me", response_model=UserResponse)
async def me(current_user: User = Depends(get_current_user)):
    return current_user
