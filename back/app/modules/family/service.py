from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import verify_password
from app.modules.family.models import FamilyMember


async def authenticate_family(db: AsyncSession, email: str, password: str) -> FamilyMember | None:
    result = await db.execute(select(FamilyMember).where(FamilyMember.email == email))
    member = result.scalar_one_or_none()
    if not member or not verify_password(password, member.password_hash):
        return None
    return member
