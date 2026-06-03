from datetime import datetime

from pydantic import BaseModel

from app.modules.cases.models import CaseStatus, STATUS_LABELS


class FamilyLoginRequest(BaseModel):
    email: str
    password: str


class FamilyTokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    expires_in: int = 3600


class FamilyCaseResponse(BaseModel):
    case_number: str
    person_full_name: str
    person_rank: str
    status: CaseStatus
    status_label: str
    status_updated_at: datetime
    new_updates_count: int = 0


class PublicHistoryEntry(BaseModel):
    old_status: CaseStatus
    old_status_label: str
    new_status: CaseStatus
    new_status_label: str
    comment: str | None
    changed_at: datetime


class FamilyStatusHistoryResponse(BaseModel):
    items: list[PublicHistoryEntry]


class FamilyUploadResponse(BaseModel):
    id: str
    original_name: str
    file_size: int
    mime_type: str
    uploaded_at: datetime

    model_config = {"from_attributes": True}


class SampleDocument(BaseModel):
    id: str
    title: str
    description: str
    pages: list[str]


class LegislationLink(BaseModel):
    title: str
    description: str
    url: str


class DocumentsResponse(BaseModel):
    sample_documents: list[SampleDocument]
    legislation: list[LegislationLink]
