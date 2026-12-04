import uuid
from datetime import UTC, datetime, timedelta

import pytest
from app.core.config import Settings, get_settings
from app.db.session import get_authenticated_db
from app.main import app
from app.modules.identity.auth import AuthUser, get_current_user
from app.modules.identity.schemas import UserProfile
from app.modules.identity.supabase_admin import get_supabase_admin
from app.modules.tenancy.schemas import (
    InviteAcceptResponse,
    InviteResponse,
    MemberResponse,
    OrganizationResponse,
)
from fastapi.testclient import TestClient

ORG_ID = uuid.uuid4()
USER_ID = uuid.uuid4()
MEMBER_ID = uuid.uuid4()
INVITE_ID = uuid.uuid4()


@pytest.fixture
def current_user() -> AuthUser:
    return AuthUser(
        id=USER_ID,
        email="ana@example.com",
        full_name="Ana",
        claims={"sub": str(USER_ID), "email": "ana@example.com"},
    )


@pytest.fixture
def authenticated(current_user: AuthUser) -> None:
    app.dependency_overrides[get_current_user] = lambda: current_user
    app.dependency_overrides[get_authenticated_db] = lambda: None
    app.dependency_overrides[get_supabase_admin] = lambda: object()
    app.dependency_overrides[get_settings] = lambda: Settings(
        _env_file=None,
        environment="test",
        supabase_url="https://test.supabase.co",
    )
    yield
    app.dependency_overrides.clear()


def organization() -> OrganizationResponse:
    return OrganizationResponse(
        id=ORG_ID,
        name="Clínica Aurora",
        slug="clinica-aurora",
        status="active",
    )


def member() -> MemberResponse:
    return MemberResponse(
        user_id=MEMBER_ID,
        email="bia@example.com",
        full_name="Bia",
        role="psychologist",
        status="active",
        crp_number=None,
        crp_uf=None,
    )


def invite() -> InviteResponse:
    now = datetime.now(UTC)
    return InviteResponse(
        id=INVITE_ID,
        email="bia@example.com",
        role="psychologist",
        expires_at=now + timedelta(days=7),
        created_at=now,
        invite_url="https://example.com/invite",
    )


def test_create_organization_route(
    client: TestClient, authenticated: None, monkeypatch: pytest.MonkeyPatch
) -> None:
    def fake(*args: object, **kwargs: object) -> OrganizationResponse:
        return organization()

    monkeypatch.setattr("app.api.v1.routes.organizations.service.create_organization", fake)

    response = client.post(
        "/api/v1/organizations",
        json={"name": "Clínica Aurora", "crp_number": "12345", "crp_uf": "SP"},
    )

    assert response.status_code == 201
    assert response.json()["id"] == str(ORG_ID)
    assert response.json()["slug"] == "clinica-aurora"


def test_read_and_update_organization_routes(
    client: TestClient, authenticated: None, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(
        "app.api.v1.routes.organizations.service.require_member",
        lambda *args, **kwargs: object(),
    )
    monkeypatch.setattr(
        "app.api.v1.routes.organizations.service.get_organization",
        lambda *args, **kwargs: organization(),
    )
    monkeypatch.setattr(
        "app.api.v1.routes.organizations.service.update_organization",
        lambda *args, **kwargs: organization(),
    )

    read_response = client.get(f"/api/v1/organizations/{ORG_ID}")
    update_response = client.patch(
        f"/api/v1/organizations/{ORG_ID}",
        json={"name": "Clínica Aurora"},
    )

    assert read_response.status_code == 200
    assert read_response.json()["name"] == "Clínica Aurora"
    assert update_response.status_code == 200


def test_member_routes(
    client: TestClient, authenticated: None, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(
        "app.api.v1.routes.organizations.service.list_members",
        lambda *args, **kwargs: [member()],
    )
    monkeypatch.setattr(
        "app.api.v1.routes.organizations.service.change_member_role",
        lambda *args, **kwargs: member(),
    )
    monkeypatch.setattr(
        "app.api.v1.routes.organizations.service.remove_member",
        lambda *args, **kwargs: None,
    )

    list_response = client.get(f"/api/v1/organizations/{ORG_ID}/members")
    update_response = client.patch(
        f"/api/v1/organizations/{ORG_ID}/members/{MEMBER_ID}",
        json={"role": "admin"},
    )
    delete_response = client.delete(f"/api/v1/organizations/{ORG_ID}/members/{MEMBER_ID}")

    assert list_response.status_code == 200
    assert list_response.json()[0]["email"] == "bia@example.com"
    assert update_response.status_code == 200
    assert delete_response.status_code == 204


def test_invite_routes(
    client: TestClient, authenticated: None, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(
        "app.api.v1.routes.organizations.service.list_invites",
        lambda *args, **kwargs: [invite()],
    )
    monkeypatch.setattr(
        "app.api.v1.routes.organizations.service.create_invite",
        lambda *args, **kwargs: invite(),
    )
    monkeypatch.setattr(
        "app.api.v1.routes.organizations.service.revoke_invite",
        lambda *args, **kwargs: None,
    )
    monkeypatch.setattr(
        "app.api.v1.routes.invites.service.accept_invite",
        lambda *args, **kwargs: InviteAcceptResponse(
            organization_id=ORG_ID,
            role="psychologist",
        ),
    )

    list_response = client.get(f"/api/v1/organizations/{ORG_ID}/invites")
    create_response = client.post(
        f"/api/v1/organizations/{ORG_ID}/invites",
        json={"email": "bia@example.com", "role": "psychologist"},
    )
    delete_response = client.delete(f"/api/v1/organizations/{ORG_ID}/invites/{INVITE_ID}")
    accept_response = client.post(f"/api/v1/invites/{INVITE_ID}/accept")

    assert list_response.status_code == 200
    assert create_response.status_code == 201
    assert create_response.json()["invite_url"] == "https://example.com/invite"
    assert delete_response.status_code == 204
    assert accept_response.status_code == 200
    assert accept_response.json()["role"] == "psychologist"


def test_update_me_route(
    client: TestClient, authenticated: None, monkeypatch: pytest.MonkeyPatch
) -> None:
    profile = UserProfile(
        id=USER_ID,
        email="ana@example.com",
        full_name="Ana Souza",
        crp_number="12345",
        crp_uf="SP",
        status="active",
    )
    monkeypatch.setattr("app.api.v1.routes.me.update_me", lambda *args, **kwargs: profile)

    response = client.patch(
        "/api/v1/me",
        json={"full_name": "Ana Souza", "crp_number": "12345", "crp_uf": "SP"},
    )

    assert response.status_code == 200
    assert response.json()["full_name"] == "Ana Souza"
    assert response.json()["has_crp"] is True
