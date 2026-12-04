import pytest
from app.core.validation import normalize_crp_uf
from app.modules.identity.schemas import UpdateMeRequest, UserProfile
from app.modules.tenancy.schemas import (
    InviteCreate,
    MemberRoleUpdate,
    OrganizationCreate,
    OrganizationUpdate,
)
from app.modules.tenancy.service import slugify
from pydantic import ValidationError


@pytest.mark.parametrize(("raw", "expected"), [("sp", "SP"), (" rj ", "RJ"), ("DF", "DF")])
def test_normalize_crp_uf_accepts_valid_uf(raw: str, expected: str) -> None:
    assert normalize_crp_uf(raw) == expected


@pytest.mark.parametrize("raw", ["", "XX", "SAO", "1"])
def test_normalize_crp_uf_rejects_invalid_uf(raw: str) -> None:
    with pytest.raises(ValueError, match="UF do CRP inválida"):
        normalize_crp_uf(raw)


def test_update_me_strips_full_name_and_normalizes_uf() -> None:
    payload = UpdateMeRequest(full_name="  Ana Souza  ", crp_number="12345", crp_uf="sp")

    assert payload.full_name == "Ana Souza"
    assert payload.crp_uf == "SP"


def test_update_me_blank_full_name_becomes_none() -> None:
    payload = UpdateMeRequest(full_name="   ")

    assert payload.full_name is None


def test_update_me_requires_crp_pair() -> None:
    with pytest.raises(ValidationError, match="juntos"):
        UpdateMeRequest(crp_number="12345")

    with pytest.raises(ValidationError, match="juntos"):
        UpdateMeRequest(crp_uf="SP")


@pytest.mark.parametrize("number", ["123", "1234567", "12a45", ""])
def test_update_me_rejects_invalid_crp_number(number: str) -> None:
    with pytest.raises(ValidationError):
        UpdateMeRequest(crp_number=number, crp_uf="SP")


def test_user_profile_reports_has_crp() -> None:
    profile = UserProfile(
        id="11111111-1111-1111-1111-111111111111",
        email="ana@example.com",
        full_name=None,
        crp_number="12345",
        crp_uf="SP",
        status="active",
    )

    assert profile.has_crp is True
    assert profile.model_dump()["has_crp"] is True


def test_user_profile_without_crp() -> None:
    profile = UserProfile(
        id="11111111-1111-1111-1111-111111111111",
        email="ana@example.com",
        full_name=None,
        crp_number=None,
        crp_uf=None,
        status="active",
    )

    assert profile.has_crp is False


def test_organization_create_normalizes_fields() -> None:
    payload = OrganizationCreate(name="  Clínica Aurora  ", crp_number="12345", crp_uf="sp")

    assert payload.name == "Clínica Aurora"
    assert payload.crp_uf == "SP"


@pytest.mark.parametrize("name", [" ", " A "])
def test_organization_create_rejects_short_name(name: str) -> None:
    with pytest.raises(ValidationError):
        OrganizationCreate(name=name, crp_number="12345", crp_uf="SP")


def test_organization_update_rejects_short_name() -> None:
    with pytest.raises(ValidationError):
        OrganizationUpdate(name=" ")


def test_invite_create_lowercases_email() -> None:
    payload = InviteCreate(email="Bia@example.com", role="psychologist")

    assert payload.email == "bia@example.com"


def test_invite_create_rejects_owner_role() -> None:
    with pytest.raises(ValidationError):
        InviteCreate(email="bia@example.com", role="owner")


def test_member_role_update_rejects_owner_role() -> None:
    with pytest.raises(ValidationError):
        MemberRoleUpdate(role="owner")


@pytest.mark.parametrize(
    ("value", "expected"),
    [
        ("Clínica Aurora", "clinica-aurora"),
        ("  Espaço  Ser  ", "espaco-ser"),
        ("###", "organizacao"),
        ("a" * 120, "a" * 80),
    ],
)
def test_slugify(value: str, expected: str) -> None:
    assert slugify(value) == expected
