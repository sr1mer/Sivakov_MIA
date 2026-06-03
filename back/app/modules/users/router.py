import uuid

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import joinedload

from app.core.database import get_db
from app.core.dependencies import require_role
from app.core.security import hash_password
from app.modules.auth.models import User, UserRole
from app.modules.units.models import Unit
from app.modules.users.schemas import (
    UserCreate,
    UserListResponse,
    UserResponse,
    UserUpdate,
)

router = APIRouter(prefix="/users", tags=["users"])

_search_only = require_role(UserRole.search_officer)


@router.get("/", response_model=UserListResponse)
async def list_users(
    role: UserRole | None = Query(None),
    unit_id: uuid.UUID | None = Query(None),
    is_active: bool | None = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
    _: User = Depends(_search_only),
):
    q = select(User).options(joinedload(User.unit))
    if role is not None:
        q = q.where(User.role == role)
    if unit_id is not None:
        q = q.where(User.unit_id == unit_id)
    if is_active is not None:
        q = q.where(User.is_active.is_(is_active))

    total = await db.scalar(select(func.count()).select_from(q.subquery()))
    result = await db.execute(q.offset((page - 1) * page_size).limit(page_size))
    items = result.scalars().all()

    rows = []
    for u in items:
        rows.append(UserResponse(
            id=u.id, email=u.email, full_name=u.full_name,
            role=u.role, unit_id=u.unit_id,
            unit_name=u.unit.name if u.unit else None,
            is_active=u.is_active, created_at=u.created_at,
        ))
    return UserListResponse(items=rows, total=total or 0, page=page, page_size=page_size)


@router.post("/", response_model=UserResponse, status_code=201)
async def create_user(
    body: UserCreate,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(_search_only),
):
    existing = await db.scalar(select(User).where(User.email == body.email))
    if existing:
        raise HTTPException(status_code=409, detail="Email вже зареєстровано")

    if body.unit_id:
        unit = await db.get(Unit, body.unit_id)
        if not unit:
            raise HTTPException(status_code=404, detail="Підрозділ не знайдено")

    user = User(
        email=body.email,
        password_hash=hash_password(body.password),
        full_name=body.full_name,
        role=body.role,
        unit_id=body.unit_id,
    )
    db.add(user)
    await db.flush()
    await db.refresh(user)
    return UserResponse(
        id=user.id, email=user.email, full_name=user.full_name,
        role=user.role, unit_id=user.unit_id, unit_name=None,
        is_active=user.is_active, created_at=user.created_at,
    )


@router.patch("/{user_id}", response_model=UserResponse)
async def update_user(
    user_id: uuid.UUID,
    body: UserUpdate,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(_search_only),
):
    user = await db.get(User, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="Користувача не знайдено")

    if body.full_name is not None:
        user.full_name = body.full_name
    if body.is_active is not None:
        user.is_active = body.is_active
    if body.unit_id is not None:
        unit = await db.get(Unit, body.unit_id)
        if not unit:
            raise HTTPException(status_code=404, detail="Підрозділ не знайдено")
        user.unit_id = body.unit_id

    await db.flush()
    await db.refresh(user)
    return UserResponse(
        id=user.id, email=user.email, full_name=user.full_name,
        role=user.role, unit_id=user.unit_id, unit_name=None,
        is_active=user.is_active, created_at=user.created_at,
    )
