from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.dependencies import require_role
from app.modules.auth.models import User, UserRole
from app.modules.units.models import Unit
from app.modules.units.schemas import UnitCreate, UnitListResponse, UnitResponse

router = APIRouter(prefix="/units", tags=["units"])

_search_only = require_role(UserRole.search_officer)


@router.get("/", response_model=UnitListResponse)
async def list_units(
    db: AsyncSession = Depends(get_db),
    _: User = Depends(_search_only),
):
    result = await db.execute(select(Unit).order_by(Unit.name))
    items = result.scalars().all()
    total = await db.scalar(select(func.count()).select_from(Unit))
    return UnitListResponse(items=list(items), total=total or 0)


@router.post("/", response_model=UnitResponse, status_code=201)
async def create_unit(
    body: UnitCreate,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(_search_only),
):
    existing = await db.scalar(select(Unit).where(Unit.code == body.code))
    if existing:
        raise HTTPException(status_code=409, detail="Підрозділ з таким кодом вже існує")

    unit = Unit(name=body.name, code=body.code)
    db.add(unit)
    await db.flush()
    await db.refresh(unit)
    return unit
