import math
import uuid
from pathlib import Path

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Query
from fastapi.responses import FileResponse
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import joinedload, selectinload

from app.core.database import get_db
from app.core.dependencies import get_current_user, require_role
from app.core.security import hash_password
from app.modules.auth.models import User, UserRole
from app.modules.cases.models import Case, CaseStatus, CaseStatusHistory
from app.modules.cases.schemas import (
    CaseCreate,
    CaseDetail,
    CaseListResponse,
    CaseSummary,
    CaseUpdate,
    CaseStatusUpdate,
    FamilyMemberCreate,
    FamilyMemberResponse,
    FamilyUploadOfficerView,
    StatusChangeResponse,
    StatusHistoryEntry,
)
from app.modules.cases.service import generate_case_number, validate_status_transition
from app.modules.family.models import FamilyMember, FamilyUpload
from app.modules.notifications.service import notify_family_status_change

router = APIRouter(prefix="/cases", tags=["cases"])

_officer = require_role(UserRole.unit_officer, UserRole.search_officer)


def _case_access_filter(q, user: User):
    if user.role == UserRole.unit_officer:
        q = q.where(Case.unit_id == user.unit_id)
    return q


@router.get("/", response_model=CaseListResponse)
async def list_cases(
    status: CaseStatus | None = Query(None),
    unit_id: uuid.UUID | None = Query(None),
    search: str | None = Query(None),
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
    user: User = Depends(_officer),
):
    q = select(Case).options(joinedload(Case.unit))
    q = _case_access_filter(q, user)

    if status:
        q = q.where(Case.status == status)
    if unit_id and user.role == UserRole.search_officer:
        q = q.where(Case.unit_id == unit_id)
    if search:
        pattern = f"%{search}%"
        q = q.where(
            Case.person_full_name.ilike(pattern) | Case.case_number.ilike(pattern)
        )

    total = await db.scalar(select(func.count()).select_from(q.subquery()))
    result = await db.execute(
        q.order_by(Case.updated_at.desc()).offset((page - 1) * page_size).limit(page_size)
    )
    cases = result.scalars().all()

    items = [
        CaseSummary(
            id=c.id, case_number=c.case_number,
            person_full_name=c.person_full_name, person_rank=c.person_rank,
            unit_id=c.unit_id, unit_name=c.unit.name,
            status=c.status, disappeared_at=c.disappeared_at, updated_at=c.updated_at,
        )
        for c in cases
    ]
    total = total or 0
    return CaseListResponse(
        items=items, total=total, page=page, page_size=page_size,
        pages=max(1, math.ceil(total / page_size)),
    )


@router.post("/", response_model=CaseDetail, status_code=201)
async def create_case(
    body: CaseCreate,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(_officer),
):
    unit_id = user.unit_id if user.role == UserRole.unit_officer else body.unit_id
    if not unit_id:
        raise HTTPException(status_code=422, detail="unit_id є обов'язковим")

    case_number = await generate_case_number(db)
    case = Case(
        case_number=case_number,
        unit_id=unit_id,
        created_by=user.id,
        status=CaseStatus.missing,
        person_full_name=body.person_full_name,
        person_rank=body.person_rank,
        person_dob=body.person_dob,
        person_call_sign=body.person_call_sign,
        disappeared_at=body.disappeared_at,
        disappeared_place=body.disappeared_place,
        circumstances=body.circumstances,
        last_contact_info=body.last_contact_info,
        documents_notes=body.documents_notes,
        notes=body.notes,
    )
    db.add(case)
    await db.flush()
    return await _load_case_detail(db, case.id)


@router.get("/{case_id}", response_model=CaseDetail)
async def get_case(
    case_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(_officer),
):
    case = await _load_case_detail(db, case_id)
    if not case:
        raise HTTPException(status_code=404, detail="Справу не знайдено")
    if user.role == UserRole.unit_officer and case.unit_id != user.unit_id:
        raise HTTPException(status_code=403, detail="Доступ заборонено")
    return case


@router.patch("/{case_id}", response_model=CaseDetail)
async def update_case(
    case_id: uuid.UUID,
    body: CaseUpdate,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(_officer),
):
    case = await db.get(Case, case_id)
    if not case:
        raise HTTPException(status_code=404, detail="Справу не знайдено")
    if user.role == UserRole.unit_officer and case.unit_id != user.unit_id:
        raise HTTPException(status_code=403, detail="Доступ заборонено")

    for field, value in body.model_dump(exclude_none=True).items():
        setattr(case, field, value)

    await db.flush()
    return await _load_case_detail(db, case_id)


@router.patch("/{case_id}/status", response_model=StatusChangeResponse)
async def update_case_status(
    case_id: uuid.UUID,
    body: CaseStatusUpdate,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(_officer),
):
    case = await db.get(Case, case_id)
    if not case:
        raise HTTPException(status_code=404, detail="Справу не знайдено")
    if user.role == UserRole.unit_officer and case.unit_id != user.unit_id:
        raise HTTPException(status_code=403, detail="Доступ заборонено")

    try:
        validate_status_transition(case.status.value, body.new_status.value)
    except ValueError as e:
        raise HTTPException(status_code=422, detail=str(e))

    old_status = case.status
    case.status = body.new_status

    history = CaseStatusHistory(
        case_id=case_id,
        changed_by=user.id,
        old_status=old_status,
        new_status=body.new_status,
        comment=body.comment,
        is_public=body.is_public,
    )
    db.add(history)
    await db.flush()
    await db.refresh(case)
    await db.refresh(history)

    background_tasks.add_task(
        notify_family_status_change,
        case_id=str(case_id),
        case_number=case.case_number,
        person_name=case.person_full_name,
        new_status=body.new_status.value,
    )

    return StatusChangeResponse(
        id=case.id,
        status=case.status,
        updated_at=case.updated_at,
        history_entry=StatusHistoryEntry(
            id=history.id,
            old_status=history.old_status,
            new_status=history.new_status,
            comment=history.comment,
            is_public=history.is_public,
            changed_by_name=user.full_name,
            changed_at=history.changed_at,
        ),
    )


@router.post("/{case_id}/family-members", response_model=FamilyMemberResponse, status_code=201)
async def add_family_member(
    case_id: uuid.UUID,
    body: FamilyMemberCreate,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(_officer),
):
    case = await db.get(Case, case_id)
    if not case:
        raise HTTPException(status_code=404, detail="Справу не знайдено")
    if user.role == UserRole.unit_officer and case.unit_id != user.unit_id:
        raise HTTPException(status_code=403, detail="Доступ заборонено")

    existing = await db.scalar(select(FamilyMember).where(FamilyMember.email == body.email))
    if existing:
        raise HTTPException(status_code=409, detail="Email вже зареєстровано")

    member = FamilyMember(
        case_id=case_id,
        full_name=body.full_name,
        relation=body.relation,
        email=body.email,
        password_hash=hash_password(body.password),
        notify_email=body.notify_email,
    )
    db.add(member)
    await db.flush()
    await db.refresh(member)
    return member


@router.get("/{case_id}/family-uploads", response_model=list[FamilyUploadOfficerView])
async def list_case_family_uploads(
    case_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(_officer),
):
    case = await db.get(Case, case_id)
    if not case:
        raise HTTPException(status_code=404, detail="Справу не знайдено")
    if user.role == UserRole.unit_officer and case.unit_id != user.unit_id:
        raise HTTPException(status_code=403, detail="Доступ заборонено")

    result = await db.execute(
        select(FamilyUpload)
        .options(joinedload(FamilyUpload.family_member))
        .where(FamilyUpload.case_id == case_id)
        .order_by(FamilyUpload.uploaded_at.desc())
    )
    uploads = result.scalars().all()

    return [
        FamilyUploadOfficerView(
            id=u.id,
            family_member_name=u.family_member.full_name,
            family_member_relation=u.family_member.relation,
            original_name=u.original_name,
            file_size=u.file_size,
            mime_type=u.mime_type,
            uploaded_at=u.uploaded_at,
        )
        for u in uploads
    ]


@router.get("/{case_id}/family-uploads/{upload_id}/download")
async def download_case_family_upload(
    case_id: uuid.UUID,
    upload_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(_officer),
):
    case = await db.get(Case, case_id)
    if not case:
        raise HTTPException(status_code=404, detail="Справу не знайдено")
    if user.role == UserRole.unit_officer and case.unit_id != user.unit_id:
        raise HTTPException(status_code=403, detail="Доступ заборонено")

    upload = await db.get(FamilyUpload, upload_id)
    if not upload or upload.case_id != case_id:
        raise HTTPException(status_code=404, detail="Файл не знайдено")

    file_path = Path("uploads") / "family" / str(upload.family_member_id) / upload.stored_name
    if not file_path.exists():
        raise HTTPException(status_code=404, detail="Файл не знайдено на диску")

    return FileResponse(
        path=str(file_path),
        media_type=upload.mime_type,
        filename=upload.original_name,
    )


async def _load_case_detail(db: AsyncSession, case_id: uuid.UUID) -> CaseDetail | None:
    result = await db.execute(
        select(Case)
        .options(
            joinedload(Case.unit),
            selectinload(Case.status_history).joinedload(CaseStatusHistory.changed_by_user),
            selectinload(Case.family_members),
        )
        .where(Case.id == case_id)
    )
    case = result.scalar_one_or_none()
    if not case:
        return None

    history = [
        StatusHistoryEntry(
            id=h.id,
            old_status=h.old_status,
            new_status=h.new_status,
            comment=h.comment,
            is_public=h.is_public,
            changed_by_name=h.changed_by_user.full_name,
            changed_at=h.changed_at,
        )
        for h in case.status_history
    ]

    return CaseDetail(
        id=case.id, case_number=case.case_number,
        unit_id=case.unit_id, unit_name=case.unit.name,
        created_by=case.created_by, status=case.status,
        person_full_name=case.person_full_name, person_rank=case.person_rank,
        person_dob=case.person_dob, person_call_sign=case.person_call_sign,
        disappeared_at=case.disappeared_at, disappeared_place=case.disappeared_place,
        circumstances=case.circumstances, last_contact_info=case.last_contact_info,
        documents_notes=case.documents_notes, notes=case.notes,
        created_at=case.created_at, updated_at=case.updated_at,
        status_history=history,
        family_members=list(case.family_members),
    )
