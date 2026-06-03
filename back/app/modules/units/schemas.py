import uuid
from datetime import datetime

from pydantic import BaseModel


class UnitCreate(BaseModel):
    name: str
    code: str


class UnitResponse(BaseModel):
    id: uuid.UUID
    name: str
    code: str
    created_at: datetime

    model_config = {"from_attributes": True}


class UnitListResponse(BaseModel):
    items: list[UnitResponse]
    total: int
