from datetime import datetime, timezone

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.cases.models import ALLOWED_TRANSITIONS


async def generate_case_number(db: AsyncSession) -> str:
    year = datetime.now(tz=timezone.utc).year
    result = await db.execute(text("SELECT get_next_case_number(:year)"), {"year": year})
    return result.scalar_one()


def validate_status_transition(current: str, new: str) -> None:
    allowed = ALLOWED_TRANSITIONS.get(current, [])
    if new not in allowed:
        if not allowed:
            raise ValueError(f"Статус '{current}' є термінальним. Зміна неможлива.")
        raise ValueError(
            f"Перехід з '{current}' до '{new}' не дозволений. "
            f"Дозволені переходи: {allowed}"
        )
