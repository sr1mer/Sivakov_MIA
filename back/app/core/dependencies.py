import uuid

from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from jose import JWTError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.security import decode_token
from app.modules.auth.models import User, UserRole
from app.modules.family.models import FamilyMember

_bearer = HTTPBearer()


async def get_current_user(
    credentials: HTTPAuthorizationCredentials = Depends(_bearer),
    db: AsyncSession = Depends(get_db),
) -> User:
    token = credentials.credentials
    try:
        payload = decode_token(token)
        sub: str = payload.get("sub", "")
        if not sub.startswith("user:"):
            raise ValueError("not an officer token")
        user_id = uuid.UUID(sub.removeprefix("user:"))
    except (JWTError, ValueError):
        raise HTTPException(status_code=401, detail="Недійсний або прострочений токен")

    user = await db.get(User, user_id)
    if not user or not user.is_active:
        raise HTTPException(status_code=401, detail="Користувача не знайдено або деактивовано")
    return user


def require_role(*roles: UserRole):
    async def check(user: User = Depends(get_current_user)) -> User:
        if user.role not in roles:
            raise HTTPException(status_code=403, detail="Недостатньо прав доступу")
        return user
    return check


async def get_current_family(
    credentials: HTTPAuthorizationCredentials = Depends(_bearer),
    db: AsyncSession = Depends(get_db),
) -> FamilyMember:
    token = credentials.credentials
    try:
        payload = decode_token(token)
        sub: str = payload.get("sub", "")
        if not sub.startswith("family:"):
            raise ValueError("not a family token")
        family_id = uuid.UUID(sub.removeprefix("family:"))
    except (JWTError, ValueError):
        raise HTTPException(status_code=401, detail="Недійсний або прострочений токен")

    member = await db.get(FamilyMember, family_id)
    if not member:
        raise HTTPException(status_code=401, detail="Член сім'ї не знайдений")
    return member
