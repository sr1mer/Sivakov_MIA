import uuid
from datetime import datetime, timezone
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException, Request, UploadFile, File
from fastapi.responses import FileResponse
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.database import get_db
from app.core.dependencies import get_current_family
from app.core.rate_limit import limiter
from app.core.security import create_family_token
from app.modules.admin.models import DocumentTemplate, LegislationLink as LegislationLinkModel
from app.modules.cases.models import Case, CaseStatusHistory, STATUS_LABELS
from app.modules.family.models import FamilyMember, FamilyUpload
from app.modules.family.schemas import (
    DocumentsResponse,
    FamilyCaseResponse,
    FamilyLoginRequest,
    FamilyStatusHistoryResponse,
    FamilyTokenResponse,
    FamilyUploadResponse,
    LegislationLink,
    PublicHistoryEntry,
    SampleDocument,
)
from app.modules.family.service import authenticate_family

router = APIRouter(prefix="/family", tags=["family"])

UPLOAD_DIR = Path("uploads") / "family"
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)

MAX_FILE_SIZE = 10 * 1024 * 1024  # 10 MB
ALLOWED_MIME_TYPES = {
    "image/jpeg", "image/png", "image/gif", "image/webp",
    "application/pdf",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
}


@router.post("/login", response_model=FamilyTokenResponse)
@limiter.limit("10/minute")
async def family_login(
    request: Request,
    body: FamilyLoginRequest,
    db: AsyncSession = Depends(get_db),
):
    member = await authenticate_family(db, body.email, body.password)
    if not member:
        raise HTTPException(status_code=401, detail="Невірний email або пароль")
    member.last_login_at = datetime.now(tz=timezone.utc)
    await db.flush()
    return FamilyTokenResponse(access_token=create_family_token(str(member.id)))


@router.get("/my-case", response_model=FamilyCaseResponse)
async def my_case(
    db: AsyncSession = Depends(get_db),
    member: FamilyMember = Depends(get_current_family),
):
    result = await db.execute(
        select(Case)
        .options(selectinload(Case.status_history))
        .where(Case.id == member.case_id)
    )
    case = result.scalar_one_or_none()
    if not case:
        raise HTTPException(status_code=404, detail="Справу не знайдено")

    status_updated_at = (
        case.status_history[0].changed_at if case.status_history else case.updated_at
    )

    new_updates_count = 0
    if member.last_login_at:
        new_updates_count = sum(
            1 for h in case.status_history
            if h.is_public and h.changed_at > member.last_login_at
        )

    return FamilyCaseResponse(
        case_number=case.case_number,
        person_full_name=case.person_full_name,
        person_rank=case.person_rank,
        status=case.status,
        status_label=STATUS_LABELS.get(case.status.value, case.status.value),
        status_updated_at=status_updated_at,
        new_updates_count=new_updates_count,
    )


@router.get("/status-history", response_model=FamilyStatusHistoryResponse)
async def status_history(
    db: AsyncSession = Depends(get_db),
    member: FamilyMember = Depends(get_current_family),
):
    result = await db.execute(
        select(CaseStatusHistory)
        .where(
            CaseStatusHistory.case_id == member.case_id,
            CaseStatusHistory.is_public.is_(True),
        )
        .order_by(CaseStatusHistory.changed_at.desc())
    )
    entries = result.scalars().all()

    items = [
        PublicHistoryEntry(
            old_status=e.old_status,
            old_status_label=STATUS_LABELS.get(e.old_status.value, e.old_status.value),
            new_status=e.new_status,
            new_status_label=STATUS_LABELS.get(e.new_status.value, e.new_status.value),
            comment=e.comment,
            changed_at=e.changed_at,
        )
        for e in entries
    ]
    return FamilyStatusHistoryResponse(items=items)


@router.get("/documents", response_model=DocumentsResponse)
async def get_documents(
    db: AsyncSession = Depends(get_db),
    _member: FamilyMember = Depends(get_current_family),
):
    tmpl_result = await db.execute(
        select(DocumentTemplate)
        .options(selectinload(DocumentTemplate.pages))
        .where(DocumentTemplate.is_active.is_(True))
        .order_by(DocumentTemplate.sort_order, DocumentTemplate.created_at)
    )
    templates = tmpl_result.scalars().all()

    leg_result = await db.execute(
        select(LegislationLinkModel)
        .where(LegislationLinkModel.is_active.is_(True))
        .order_by(LegislationLinkModel.sort_order, LegislationLinkModel.created_at)
    )
    legislation_rows = leg_result.scalars().all()

    sample_documents = [
        SampleDocument(
            id=str(t.id),
            title=t.title,
            description=t.description,
            pages=[p.filename for p in t.pages],
        )
        for t in templates
    ]

    legislation = [
        LegislationLink(title=l.title, description=l.description, url=l.url)
        for l in legislation_rows
    ]

    return DocumentsResponse(sample_documents=sample_documents, legislation=legislation)


@router.post("/uploads", response_model=FamilyUploadResponse, status_code=201)
async def upload_file(
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
    member: FamilyMember = Depends(get_current_family),
):
    if file.content_type not in ALLOWED_MIME_TYPES:
        raise HTTPException(
            status_code=415,
            detail=f"Непідтримуваний тип файлу. Дозволені: JPEG, PNG, PDF, DOC, DOCX",
        )

    content = await file.read()
    if len(content) > MAX_FILE_SIZE:
        raise HTTPException(status_code=413, detail="Файл перевищує максимальний розмір 10 МБ")

    stored_name = f"{uuid.uuid4()}{Path(file.filename or 'file').suffix}"
    member_dir = UPLOAD_DIR / str(member.id)
    member_dir.mkdir(parents=True, exist_ok=True)
    (member_dir / stored_name).write_bytes(content)

    upload = FamilyUpload(
        family_member_id=member.id,
        case_id=member.case_id,
        stored_name=stored_name,
        original_name=file.filename or stored_name,
        file_size=len(content),
        mime_type=file.content_type,
    )
    db.add(upload)
    await db.flush()
    await db.refresh(upload)

    return FamilyUploadResponse(
        id=str(upload.id),
        original_name=upload.original_name,
        file_size=upload.file_size,
        mime_type=upload.mime_type,
        uploaded_at=upload.uploaded_at,
    )


@router.get("/uploads", response_model=list[FamilyUploadResponse])
async def list_uploads(
    db: AsyncSession = Depends(get_db),
    member: FamilyMember = Depends(get_current_family),
):
    result = await db.execute(
        select(FamilyUpload)
        .where(FamilyUpload.family_member_id == member.id)
        .order_by(FamilyUpload.uploaded_at.desc())
    )
    uploads = result.scalars().all()
    return [
        FamilyUploadResponse(
            id=str(u.id),
            original_name=u.original_name,
            file_size=u.file_size,
            mime_type=u.mime_type,
            uploaded_at=u.uploaded_at,
        )
        for u in uploads
    ]


@router.get("/uploads/{upload_id}/download")
async def download_upload(
    upload_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    member: FamilyMember = Depends(get_current_family),
):
    upload = await db.get(FamilyUpload, upload_id)
    if not upload or upload.family_member_id != member.id:
        raise HTTPException(status_code=404, detail="Файл не знайдено")

    file_path = UPLOAD_DIR / str(member.id) / upload.stored_name
    if not file_path.exists():
        raise HTTPException(status_code=404, detail="Файл не знайдено на сервері")

    return FileResponse(
        path=str(file_path),
        filename=upload.original_name,
        media_type=upload.mime_type,
    )


@router.delete("/uploads/{upload_id}", status_code=204)
async def delete_upload(
    upload_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    member: FamilyMember = Depends(get_current_family),
):
    upload = await db.get(FamilyUpload, upload_id)
    if not upload or upload.family_member_id != member.id:
        raise HTTPException(status_code=404, detail="Файл не знайдено")

    file_path = UPLOAD_DIR / str(member.id) / upload.stored_name
    if file_path.exists():
        file_path.unlink()

    await db.delete(upload)
    await db.flush()
