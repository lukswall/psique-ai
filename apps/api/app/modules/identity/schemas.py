from datetime import datetime
from uuid import UUID

from pydantic import (
    BaseModel,
    ConfigDict,
    EmailStr,
    Field,
    computed_field,
    field_validator,
    model_validator,
)

from app.core.validation import normalize_crp_uf


class UserProfile(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    email: EmailStr
    full_name: str | None
    crp_number: str | None
    crp_uf: str | None
    status: str

    @computed_field  # type: ignore[prop-decorator]
    @property
    def has_crp(self) -> bool:
        return bool(self.crp_number and self.crp_uf)


class UpdateMeRequest(BaseModel):
    full_name: str | None = Field(default=None, max_length=200)
    crp_number: str | None = Field(default=None, pattern=r"^\d{4,6}$")
    crp_uf: str | None = None

    @field_validator("full_name")
    @classmethod
    def strip_full_name(cls, value: str | None) -> str | None:
        if value is None:
            return None
        stripped = value.strip()
        return stripped or None

    @field_validator("crp_uf")
    @classmethod
    def validate_crp_uf(cls, value: str | None) -> str | None:
        if value is None:
            return None
        return normalize_crp_uf(value)

    @model_validator(mode="after")
    def validate_crp_pair(self) -> "UpdateMeRequest":
        if (self.crp_number is None) != (self.crp_uf is None):
            raise ValueError("Informe número e UF do CRP juntos.")
        return self


class MembershipSummary(BaseModel):
    organization_id: UUID
    organization_name: str
    organization_slug: str
    role: str
    status: str


class PendingInviteSummary(BaseModel):
    id: UUID
    organization_id: UUID
    organization_name: str
    role: str
    expires_at: datetime


class MeResponse(BaseModel):
    user: UserProfile | None
    memberships: list[MembershipSummary]
    pending_invites: list[PendingInviteSummary]
    needs_onboarding: bool
