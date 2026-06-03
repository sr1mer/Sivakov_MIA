import uuid
from pydantic import BaseModel


# ── Statistics ────────────────────────────────────────────────────────────────

class UnitStats(BaseModel):
    unit_id: uuid.UUID
    unit_name: str
    total: int
    active: int
    closed: int


class MonthlyTrend(BaseModel):
    month: str  # YYYY-MM
    created: int
    closed: int


class StatisticsResponse(BaseModel):
    total_cases: int
    cases_by_status: dict[str, int]
    cases_by_unit: list[UnitStats]
    monthly_trend: list[MonthlyTrend]
    total_family_members: int
    cases_without_family: int
    avg_days_open: float


# ── Document Templates ────────────────────────────────────────────────────────

class DocumentTemplatePageResponse(BaseModel):
    id: str
    filename: str
    page_order: int

    model_config = {"from_attributes": True}


class DocumentTemplateResponse(BaseModel):
    id: str
    title: str
    description: str
    sort_order: int
    is_active: bool
    pages: list[DocumentTemplatePageResponse]

    model_config = {"from_attributes": True}


class DocumentTemplateCreate(BaseModel):
    title: str
    description: str = ""
    sort_order: int = 0
    is_active: bool = True


class DocumentTemplateUpdate(BaseModel):
    title: str | None = None
    description: str | None = None
    sort_order: int | None = None
    is_active: bool | None = None


# ── Legislation Links ─────────────────────────────────────────────────────────

class LegislationLinkResponse(BaseModel):
    id: str
    title: str
    description: str
    url: str
    sort_order: int
    is_active: bool

    model_config = {"from_attributes": True}


class LegislationLinkCreate(BaseModel):
    title: str
    description: str = ""
    url: str
    sort_order: int = 0
    is_active: bool = True


class LegislationLinkUpdate(BaseModel):
    title: str | None = None
    description: str | None = None
    url: str | None = None
    sort_order: int | None = None
    is_active: bool | None = None
