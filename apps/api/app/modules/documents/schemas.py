from datetime import date as date_type
from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, Field, field_validator


def _validate_document_date(value: date_type) -> date_type:
    today = date_type.today()
    if value > today:
        raise ValueError("Data do documento não pode estar no futuro.")
    if value < date_type(2000, 1, 1):
        raise ValueError("Data do documento inválida.")
    return value


class DocumentSections(BaseModel):
    motivo: str = Field(min_length=1, max_length=20_000)
    procedimentos: str = Field(min_length=1, max_length=20_000)
    resultados: str = Field(min_length=1, max_length=20_000)
    interpretacao: str = Field(min_length=1, max_length=20_000)
    conclusao: str = Field(min_length=1, max_length=20_000)
    referencias: str = Field(default="", max_length=20_000)

    @field_validator("*")
    @classmethod
    def strip_section(cls, value: str) -> str:
        stripped = value.strip()
        if value is not None and len(stripped) == 0 and value != "":
            raise ValueError("Seção não pode ficar vazia.")
        return stripped


class DocumentContentInput(BaseModel):
    sections: DocumentSections
    place: str = Field(min_length=2, max_length=200)
    date: date_type

    @field_validator("place")
    @classmethod
    def strip_place(cls, value: str) -> str:
        stripped = value.strip()
        if len(stripped) < 2:
            raise ValueError("Local muito curto.")
        return stripped

    @field_validator("date")
    @classmethod
    def validate_date(cls, value: date_type) -> date_type:
        return _validate_document_date(value)


class PatientSnapshot(BaseModel):
    full_name: str
    birth_date: date_type


class ProfessionalSnapshot(BaseModel):
    full_name: str
    crp: str


class DocumentContent(BaseModel):
    patient: PatientSnapshot
    professional: ProfessionalSnapshot
    sections: DocumentSections
    place: str
    date: date_type


class DocumentCreate(BaseModel):
    case_id: UUID
    template_id: UUID
    title: str | None = Field(default=None, max_length=200)
    content: DocumentContentInput

    @field_validator("title")
    @classmethod
    def strip_title(cls, value: str | None) -> str | None:
        if value is None:
            return None
        stripped = value.strip()
        if len(stripped) < 2:
            raise ValueError("Título do documento muito curto.")
        return stripped


class DocumentUpdate(BaseModel):
    title: str | None = Field(default=None, max_length=200)
    content: DocumentContentInput

    @field_validator("title")
    @classmethod
    def strip_title(cls, value: str | None) -> str | None:
        if value is None:
            return None
        stripped = value.strip()
        if len(stripped) < 2:
            raise ValueError("Título do documento muito curto.")
        return stripped


class DocumentTemplateResponse(BaseModel):
    id: UUID
    code: str
    name: str
    document_type: str
    version: int
    is_system: bool


class DocumentVersionResponse(BaseModel):
    version_no: int
    content: DocumentContent
    content_hash: str
    created_at: datetime


class DocumentResponse(BaseModel):
    id: UUID
    case_id: UUID
    case_title: str
    patient_name: str
    template_code: str
    reference_code: str
    title: str
    document_type: str
    status: str
    current_version_no: int
    created_at: datetime
    updated_at: datetime


class DocumentDetailResponse(DocumentResponse):
    current_version: DocumentVersionResponse
