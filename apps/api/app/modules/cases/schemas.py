from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator


class CaseCreate(BaseModel):
    patient_id: UUID
    title: str = Field(min_length=2, max_length=200)

    @field_validator("title")
    @classmethod
    def strip_title(cls, value: str) -> str:
        stripped = value.strip()
        if len(stripped) < 2:
            raise ValueError("Título do caso muito curto.")
        return stripped


class CaseUpdate(BaseModel):
    title: str = Field(min_length=2, max_length=200)

    @field_validator("title")
    @classmethod
    def strip_title(cls, value: str) -> str:
        stripped = value.strip()
        if len(stripped) < 2:
            raise ValueError("Título do caso muito curto.")
        return stripped


class CaseResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    patient_id: UUID
    patient_name: str
    title: str
    status: str
    opened_at: datetime
    closed_at: datetime | None
    created_at: datetime
    document_count: int = 0
