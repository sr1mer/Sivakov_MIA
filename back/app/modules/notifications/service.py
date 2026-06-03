import logging
import smtplib
import uuid
from datetime import datetime, timezone
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText

from sqlalchemy import select

from app.core.config import settings
from app.core.database import async_session_factory
from app.modules.cases.models import STATUS_LABELS
from app.modules.family.models import FamilyMember

logger = logging.getLogger(__name__)


async def notify_family_status_change(
    case_id: str,
    case_number: str,
    person_name: str,
    new_status: str,
) -> None:
    if not settings.SMTP_HOST or not settings.SMTP_USER:
        return

    async with async_session_factory() as db:
        result = await db.execute(
            select(FamilyMember).where(
                FamilyMember.case_id == uuid.UUID(case_id),
                FamilyMember.notify_email.is_(True),
            )
        )
        members = result.scalars().all()

    if not members:
        return

    status_label = STATUS_LABELS.get(new_status, new_status)
    changed_at = datetime.now(tz=timezone.utc).strftime("%d.%m.%Y о %H:%M UTC")

    subject = f"[Повернення] Зміна статусу справи {case_number}"
    body = (
        f"Шановний(а) родиче,\n\n"
        f"Статус справи змінено.\n\n"
        f"Справа: {case_number}\n"
        f"Військовослужбовець: {person_name}\n"
        f"Новий статус: {status_label}\n"
        f"Дата зміни: {changed_at}\n\n"
        f"З повагою,\n"
        f"Система «Повернення» — ЗСУ"
    )

    for member in members:
        _send_email(member.email, subject, body)


def _send_email(to: str, subject: str, body: str) -> None:
    try:
        msg = MIMEMultipart()
        msg["From"] = settings.EMAILS_FROM
        msg["To"] = to
        msg["Subject"] = subject
        msg.attach(MIMEText(body, "plain", "utf-8"))

        with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT) as server:
            if settings.SMTP_TLS:
                server.starttls()
            server.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
            server.send_message(msg)
    except Exception as e:
        logger.error("Failed to send email to %s: %s", to, e)
