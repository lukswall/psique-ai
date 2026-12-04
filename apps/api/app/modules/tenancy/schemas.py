from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

from app.core.validation import normalize_crp_uf


class OrganizationCreate(BaseModel):
    name: str = Field(min_length=2, max_length=200)
    crp_number: str = Field(pattern=r"^\d{4,6}$")
    crp_uf: str

    @field_validator("name")
    @classmethod
    def strip_name(cls, value: str) -> str:
        stripped = value.strip()
        if len(stripped) < 2:
            raise ValueError("Nome da organização muito curto.")
        return stripped

    @field_validator("crp_uf")
    @classmethod
    def validate_crp_uf(cls, value: str) -> str:
        return normalize_crp_uf(value)


class OrganizationUpdate(BaseModel):
    name: str = Field(min_length=2, max_length=200)

    @field_validator("name")
    @classmethod
    def strip_name(cls, value: str) -> str:
        stripped = value.strip()
        if len(stripped) < 2:
            raise ValueError("Nome da organização muito curto.")
        return stripped


class OrganizationResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    name: str
    slug: str
    status: str


class MemberResponse(BaseModel):
    user_id: UUID
    email: EmailStr
    full_name: str | None
    role: str
    status: str
    crp_number: str | None
    crp_uf: str | None


class MemberRoleUpdate(BaseModel):
    role: Literal["admin", "psychologist"]


class InviteCreate(BaseModel):
    email: EmailStr
    role: Literal["admin", "psychologist"]

    @field_validator("email")
    @classmethod
    def lower_email(cls, value: str) -> str:
        return value.lower()


class InviteResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    email: EmailStr
    role: str
    expires_at: datetime
    created_at: datetime
    invite_url: str | None = None
    email_sent: bool = False
    existing_user: bool = False


class InviteAcceptResponse(BaseModel):
    organization_id: UUID
    role: str
