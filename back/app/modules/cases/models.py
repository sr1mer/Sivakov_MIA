import uuid
from datetime import date, datetime
from enum import Enum as PyEnum

from sqlalchemy import Boolean, Date, DateTime, Enum, ForeignKey, String, Text, func
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class CaseStatus(str, PyEnum):
    missing = "missing"
    searching = "searching"
    prisoner = "prisoner"
    found_alive = "found_alive"
    confirmed_dead = "confirmed_dead"
    returned = "returned"
    closed = "closed"


ALLOWED_TRANSITIONS: dict[str, list[str]] = {
    "missing":        ["searching", "prisoner", "found_alive", "confirmed_dead"],
    "searching":      ["prisoner", "found_alive", "confirmed_dead"],
    "prisoner":       ["returned", "confirmed_dead"],
    "found_alive":    ["returned"],
    "confirmed_dead": ["closed"],
    "returned":       ["closed"],
    "closed":         [],
}

STATUS_LABELS: dict[str, str] = {
    "missing":        "Зник безвісти",
    "searching":      "В розшуку",
    "prisoner":       "У полоні",
    "found_alive":    "Знайдений живим",
    "confirmed_dead": "Підтверджено загибель",
    "returned":       "Повернувся",
    "closed":         "Справу закрито",
}


class Case(Base):
    __tablename__ = "cases"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    case_number: Mapped[str] = mapped_column(String(20), unique=True, nullable=False, index=True)
    unit_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("units.id"), nullable=False)
    created_by: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)
    status: Mapped[CaseStatus] = mapped_column(
        Enum(CaseStatus, name="case_status_enum"), nullable=False, default=CaseStatus.missing
    )

    person_full_name: Mapped[str] = mapped_column(String(255), nullable=False)
    person_rank: Mapped[str] = mapped_column(String(100), nullable=False)
    person_dob: Mapped[date | None] = mapped_column(Date, nullable=True)
    person_call_sign: Mapped[str | None] = mapped_column(String(100), nullable=True)

    disappeared_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    disappeared_place: Mapped[str] = mapped_column(String(500), nullable=False)
    circumstances: Mapped[str] = mapped_column(Text, nullable=False)
    last_contact_info: Mapped[str | None] = mapped_column(Text, nullable=True)

    documents_notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

    unit: Mapped["Unit"] = relationship("Unit", back_populates="cases")
    creator: Mapped["User"] = relationship("User", foreign_keys=[created_by])
    status_history: Mapped[list["CaseStatusHistory"]] = relationship(
        "CaseStatusHistory", back_populates="case", order_by="CaseStatusHistory.changed_at.desc()"
    )
    family_members: Mapped[list["FamilyMember"]] = relationship("FamilyMember", back_populates="case")


class CaseStatusHistory(Base):
    __tablename__ = "case_status_history"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    case_id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("cases.id"), nullable=False)
    changed_by: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), ForeignKey("users.id"), nullable=False)
    old_status: Mapped[CaseStatus] = mapped_column(Enum(CaseStatus, name="case_status_enum"), nullable=False)
    new_status: Mapped[CaseStatus] = mapped_column(Enum(CaseStatus, name="case_status_enum"), nullable=False)
    comment: Mapped[str | None] = mapped_column(Text, nullable=True)
    is_public: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    changed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    case: Mapped["Case"] = relationship("Case", back_populates="status_history")
    changed_by_user: Mapped["User"] = relationship("User", foreign_keys=[changed_by])
