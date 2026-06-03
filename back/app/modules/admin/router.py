import uuid
from datetime import date, timedelta
from pathlib import Path

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from sqlalchemy import case, func, select, text
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.database import get_db
from app.core.dependencies import require_role
from app.modules.admin.models import DocumentTemplate, DocumentTemplatePage, LegislationLink
from app.modules.admin.schemas import (
    DocumentTemplateCreate, DocumentTemplatePageResponse,
    DocumentTemplateResponse, DocumentTemplateUpdate,
    LegislationLinkCreate, LegislationLinkResponse, LegislationLinkUpdate,
    MonthlyTrend, StatisticsResponse, UnitStats,
)
from app.modules.auth.models import User, UserRole
from app.modules.cases.models import Case, CaseStatus
from app.modules.family.models import FamilyMember
from app.modules.units.models import Unit

router = APIRouter(prefix="/admin", tags=["admin"])

_search_officer = require_role(UserRole.search_officer)

STATIC_DOCS_DIR = Path("static") / "documents"
STATIC_DOCS_DIR.mkdir(parents=True, exist_ok=True)

ALLOWED_IMAGE_TYPES = {"image/jpeg", "image/png", "image/webp", "image/gif"}

_ACTIVE_STATUSES = (
    CaseStatus.missing,
    CaseStatus.searching,
    CaseStatus.prisoner,
    CaseStatus.found_alive,
)


# ── Statistics ────────────────────────────────────────────────────────────────

@router.get("/statistics", response_model=StatisticsResponse)
async def get_statistics(
    db: AsyncSession = Depends(get_db),
    _: User = Depends(_search_officer),
):
    total_cases: int = await db.scalar(select(func.count()).select_from(Case)) or 0

    status_rows = (await db.execute(
        select(Case.status, func.count().label("cnt")).group_by(Case.status)
    )).all()
    all_statuses = {s.value: 0 for s in CaseStatus}
    for row in status_rows:
        all_statuses[row.status.value] = row.cnt

    unit_rows = (await db.execute(
        select(
            Unit.id, Unit.name,
            func.count(Case.id).label("total"),
            func.sum(case((Case.status == CaseStatus.closed, 0), else_=1)).label("active"),
            func.sum(case((Case.status == CaseStatus.closed, 1), else_=0)).label("closed"),
        )
        .join(Case, Case.unit_id == Unit.id, isouter=True)
        .group_by(Unit.id, Unit.name)
        .order_by(func.count(Case.id).desc())
    )).all()

    cases_by_unit = [
        UnitStats(unit_id=r.id, unit_name=r.name, total=r.total or 0,
                  active=r.active or 0, closed=r.closed or 0)
        for r in unit_rows
    ]

    trend_rows = (await db.execute(
        select(
            func.to_char(Case.created_at, "YYYY-MM").label("month"),
            func.count().label("created"),
            func.sum(case((Case.status == CaseStatus.closed, 1), else_=0)).label("closed"),
        )
        .where(Case.created_at >= (date.today() - timedelta(days=365)))
        .group_by(text("month"))
        .order_by(text("month"))
    )).all()

    monthly_trend = [
        MonthlyTrend(month=r.month, created=r.created, closed=r.closed or 0)
        for r in trend_rows
    ]

    total_family: int = await db.scalar(select(func.count()).select_from(FamilyMember)) or 0
    cases_with_family_subq = select(FamilyMember.case_id).distinct().scalar_subquery()
    cases_without_family: int = await db.scalar(
        select(func.count()).select_from(Case).where(Case.id.not_in(cases_with_family_subq))
    ) or 0

    avg_result = await db.scalar(
        select(func.avg(func.extract("epoch", func.now() - Case.disappeared_at) / 86400))
        .where(Case.status.in_(_ACTIVE_STATUSES))
    )
    avg_days_open = round(float(avg_result), 1) if avg_result else 0.0

    return StatisticsResponse(
        total_cases=total_cases,
        cases_by_status=all_statuses,
        cases_by_unit=cases_by_unit,
        monthly_trend=monthly_trend,
        total_family_members=total_family,
        cases_without_family=cases_without_family,
        avg_days_open=avg_days_open,
    )


# ── Document Templates ────────────────────────────────────────────────────────

def _tmpl_to_response(t: DocumentTemplate) -> DocumentTemplateResponse:
    return DocumentTemplateResponse(
        id=str(t.id),
        title=t.title,
        description=t.description,
        sort_order=t.sort_order,
        is_active=t.is_active,
        pages=[
            DocumentTemplatePageResponse(id=str(p.id), filename=p.filename, page_order=p.page_order)
            for p in t.pages
        ],
    )


@router.get("/doc-templates", response_model=list[DocumentTemplateResponse])
async def list_doc_templates(
    db: AsyncSession = Depends(get_db),
    _: User = Depends(_search_officer),
):
    result = await db.execute(
        select(DocumentTemplate)
        .options(selectinload(DocumentTemplate.pages))
        .order_by(DocumentTemplate.sort_order, DocumentTemplate.created_at)
    )
    return [_tmpl_to_response(t) for t in result.scalars().all()]


@router.post("/doc-templates", response_model=DocumentTemplateResponse, status_code=201)
async def create_doc_template(
    body: DocumentTemplateCreate,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(_search_officer),
):
    tmpl = DocumentTemplate(**body.model_dump())
    db.add(tmpl)
    await db.flush()
    await db.refresh(tmpl, ["pages"])
    return _tmpl_to_response(tmpl)


@router.patch("/doc-templates/{tmpl_id}", response_model=DocumentTemplateResponse)
async def update_doc_template(
    tmpl_id: uuid.UUID,
    body: DocumentTemplateUpdate,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(_search_officer),
):
    result = await db.execute(
        select(DocumentTemplate)
        .options(selectinload(DocumentTemplate.pages))
        .where(DocumentTemplate.id == tmpl_id)
    )
    tmpl = result.scalar_one_or_none()
    if not tmpl:
        raise HTTPException(status_code=404, detail="Шаблон не знайдено")
    for field, value in body.model_dump(exclude_none=True).items():
        setattr(tmpl, field, value)
    await db.flush()
    return _tmpl_to_response(tmpl)


@router.delete("/doc-templates/{tmpl_id}", status_code=204)
async def delete_doc_template(
    tmpl_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(_search_officer),
):
    result = await db.execute(
        select(DocumentTemplate)
        .options(selectinload(DocumentTemplate.pages))
        .where(DocumentTemplate.id == tmpl_id)
    )
    tmpl = result.scalar_one_or_none()
    if not tmpl:
        raise HTTPException(status_code=404, detail="Шаблон не знайдено")
    for page in tmpl.pages:
        _delete_page_file(page.filename)
    await db.delete(tmpl)
    await db.flush()


@router.post("/doc-templates/{tmpl_id}/pages", response_model=DocumentTemplatePageResponse, status_code=201)
async def add_doc_template_page(
    tmpl_id: uuid.UUID,
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
    _: User = Depends(_search_officer),
):
    tmpl = await db.get(DocumentTemplate, tmpl_id)
    if not tmpl:
        raise HTTPException(status_code=404, detail="Шаблон не знайдено")
    if file.content_type not in ALLOWED_IMAGE_TYPES:
        raise HTTPException(status_code=415, detail="Дозволені лише зображення (JPEG, PNG, WEBP, GIF)")

    content = await file.read()
    if len(content) > 10 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="Файл перевищує 10 МБ")

    suffix = Path(file.filename or "page.jpg").suffix or ".jpg"
    filename = f"{uuid.uuid4()}{suffix}"
    (STATIC_DOCS_DIR / filename).write_bytes(content)

    max_order_row = await db.scalar(
        select(func.max(DocumentTemplatePage.page_order))
        .where(DocumentTemplatePage.template_id == tmpl_id)
    )
    next_order = (max_order_row or -1) + 1

    page = DocumentTemplatePage(template_id=tmpl_id, filename=filename, page_order=next_order)
    db.add(page)
    await db.flush()
    await db.refresh(page)
    return DocumentTemplatePageResponse(id=str(page.id), filename=page.filename, page_order=page.page_order)


@router.delete("/doc-templates/{tmpl_id}/pages/{page_id}", status_code=204)
async def delete_doc_template_page(
    tmpl_id: uuid.UUID,
    page_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(_search_officer),
):
    page = await db.get(DocumentTemplatePage, page_id)
    if not page or page.template_id != tmpl_id:
        raise HTTPException(status_code=404, detail="Сторінку не знайдено")
    _delete_page_file(page.filename)
    await db.delete(page)
    await db.flush()


def _delete_page_file(filename: str) -> None:
    path = STATIC_DOCS_DIR / filename
    if path.exists():
        try:
            path.unlink()
        except OSError:
            pass


# ── Legislation Links ─────────────────────────────────────────────────────────

@router.get("/legislation", response_model=list[LegislationLinkResponse])
async def list_legislation(
    db: AsyncSession = Depends(get_db),
    _: User = Depends(_search_officer),
):
    result = await db.execute(
        select(LegislationLink).order_by(LegislationLink.sort_order, LegislationLink.created_at)
    )
    return [
        LegislationLinkResponse(
            id=str(l.id), title=l.title, description=l.description,
            url=l.url, sort_order=l.sort_order, is_active=l.is_active,
        )
        for l in result.scalars().all()
    ]


@router.post("/legislation", response_model=LegislationLinkResponse, status_code=201)
async def create_legislation(
    body: LegislationLinkCreate,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(_search_officer),
):
    link = LegislationLink(**body.model_dump())
    db.add(link)
    await db.flush()
    await db.refresh(link)
    return LegislationLinkResponse(
        id=str(link.id), title=link.title, description=link.description,
        url=link.url, sort_order=link.sort_order, is_active=link.is_active,
    )


@router.patch("/legislation/{link_id}", response_model=LegislationLinkResponse)
async def update_legislation(
    link_id: uuid.UUID,
    body: LegislationLinkUpdate,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(_search_officer),
):
    link = await db.get(LegislationLink, link_id)
    if not link:
        raise HTTPException(status_code=404, detail="Посилання не знайдено")
    for field, value in body.model_dump(exclude_none=True).items():
        setattr(link, field, value)
    await db.flush()
    return LegislationLinkResponse(
        id=str(link.id), title=link.title, description=link.description,
        url=link.url, sort_order=link.sort_order, is_active=link.is_active,
    )


@router.delete("/legislation/{link_id}", status_code=204)
async def delete_legislation(
    link_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    _: User = Depends(_search_officer),
):
    link = await db.get(LegislationLink, link_id)
    if not link:
        raise HTTPException(status_code=404, detail="Посилання не знайдено")
    await db.delete(link)
    await db.flush()
