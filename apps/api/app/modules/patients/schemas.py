from datetime import date, datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator


def _validate_birth_date(value: date) -> date:
    today = date.today()
    if value > today:
        raise ValueError("Data de nascimento não pode estar no futuro.")
    if value < date(1900, 1, 1):
        raise ValueError("Data de nascimento inválida.")
    return value


class PatientCreate(BaseModel):
    full_name: str = Field(min_length=2, max_length=200)
    birth_date: date
    email: EmailStr | None = None
    phone: str | None = Field(default=None, max_length=30)

    @field_validator("full_name")
    @classmethod
    def strip_name(cls, value: str) -> str:
        stripped = value.strip()
        if len(stripped) < 2:
            raise ValueError("Nome do paciente muito curto.")
        return stripped

    @field_validator("birth_date")
    @classmethod
    def validate_birth_date(cls, value: date) -> date:
        return _validate_birth_date(value)

    @field_validator("email", mode="before")
    @classmethod
    def normalize_email(cls, value: object) -> object:
        if isinstance(value, str):
            stripped = value.strip().lower()
            return stripped or None
        return value

    @field_validator("phone", mode="before")
    @classmethod
    def normalize_phone(cls, value: object) -> object:
        if isinstance(value, str):
            stripped = value.strip()
            return stripped or None
        return value


class PatientUpdate(BaseModel):
    full_name: str | None = Field(default=None, min_length=2, max_length=200)
    birth_date: date | None = None
    email: EmailStr | None = None
    phone: str | None = Field(default=None, max_length=30)

    @field_validator("full_name")
    @classmethod
    def strip_name(cls, value: str | None) -> str | None:
        if value is None:
            return None
        stripped = value.strip()
        if len(stripped) < 2:
            raise ValueError("Nome do paciente muito curto.")
        return stripped

    @field_validator("birth_date")
    @classmethod
    def validate_birth_date(cls, value: date | None) -> date | None:
        if value is None:
            return None
        return _validate_birth_date(value)

    @field_validator("email", mode="before")
    @classmethod
    def normalize_email(cls, value: object) -> object:
        if isinstance(value, str):
            stripped = value.strip().lower()
            return stripped or None
        return value

    @field_validator("phone", mode="before")
    @classmethod
    def normalize_phone(cls, value: object) -> object:
        if isinstance(value, str):
            stripped = value.strip()
            return stripped or None
        return value


class ConsentCreate(BaseModel):
    version: str = Field(min_length=1, max_length=20)

    @field_validator("version")
    @classmethod
    def strip_version(cls, value: str) -> str:
        stripped = value.strip()
        if not stripped:
            raise ValueError("Versão do consentimento obrigatória.")
        return stripped


class ConsentResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    type: str
    version: str
    granted_at: datetime
    revoked_at: datetime | None


class PatientResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    full_name: str
    birth_date: date
    email: EmailStr | None
    phone: str | None
    status: str
    created_at: datetime
    active_consent: ConsentResponse | None = None
