import uuid
from datetime import date, datetime

from pydantic import BaseModel

from app.modules.cases.models import CaseStatus


class StatusHistoryEntry(BaseModel):
    id: uuid.UUID
    old_status: CaseStatus
    new_status: CaseStatus
    comment: str | None
    is_public: bool
    changed_by_name: str
    changed_at: datetime

    model_config = {"from_attributes": True}


class FamilyMemberBrief(BaseModel):
    id: uuid.UUID
    full_name: str
    relation: str
    email: str
    notify_email: bool

    model_config = {"from_attributes": True}


class CaseCreate(BaseModel):
    person_full_name: str
    person_rank: str
    person_dob: date | None = None
    person_call_sign: str | None = None
    disappeared_at: datetime
    disappeared_place: str
    circumstances: str
    last_contact_info: str | None = None
    documents_notes: str | None = None
    notes: str | None = None
    unit_id: uuid.UUID | None = None


class CaseUpdate(BaseModel):
    circumstances: str | None = None
    last_contact_info: str | None = None
    documents_notes: str | None = None
    notes: str | None = None


class CaseStatusUpdate(BaseModel):
    new_status: CaseStatus
    comment: str | None = None
    is_public: bool = False


class CaseSummary(BaseModel):
    id: uuid.UUID
    case_number: str
    person_full_name: str
    person_rank: str
    unit_id: uuid.UUID
    unit_name: str
    status: CaseStatus
    disappeared_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class CaseListResponse(BaseModel):
    items: list[CaseSummary]
    total: int
    page: int
    page_size: int
    pages: int


class CaseDetail(BaseModel):
    id: uuid.UUID
    case_number: str
    unit_id: uuid.UUID
    unit_name: str
    created_by: uuid.UUID
    status: CaseStatus
    person_full_name: str
    person_rank: str
    person_dob: date | None
    person_call_sign: str | None
    disappeared_at: datetime
    disappeared_place: str
    circumstances: str
    last_contact_info: str | None
    documents_notes: str | None
    notes: str | None
    created_at: datetime
    updated_at: datetime
    status_history: list[StatusHistoryEntry]
    family_members: list[FamilyMemberBrief]

    model_config = {"from_attributes": True}


class StatusChangeResponse(BaseModel):
    id: uuid.UUID
    status: CaseStatus
    updated_at: datetime
    history_entry: StatusHistoryEntry


class FamilyUploadOfficerView(BaseModel):
    id: uuid.UUID
    family_member_name: str
    family_member_relation: str
    original_name: str
    file_size: int
    mime_type: str
    uploaded_at: datetime


class FamilyMemberCreate(BaseModel):
    full_name: str
    relation: str
    email: str
    password: str
    notify_email: bool = True


class FamilyMemberResponse(BaseModel):
    id: uuid.UUID
    case_id: uuid.UUID
    full_name: str
    relation: str
    email: str
    notify_email: bool
    created_at: datetime

    model_config = {"from_attributes": True}
