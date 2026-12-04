import uuid

import pytest
from app.core.config import Settings
from app.core.errors import ApiError
from app.modules.identity import service as identity_service
from app.modules.identity.schemas import UpdateMeRequest
from app.modules.identity.supabase_admin import InviteLinkResult
from app.modules.tenancy import service
from app.modules.tenancy.schemas import (
    InviteCreate,
    MemberRoleUpdate,
    OrganizationCreate,
    OrganizationUpdate,
)
from sqlalchemy import text
from sqlalchemy.orm import Session

from tests.integration.helpers import (
    SyntheticUser,
    as_admin,
    as_user,
    auth_user,
    make_user,
)


class FakeAdminClient:
    def __init__(self, result: InviteLinkResult | None = None) -> None:
        self.result = result or InviteLinkResult(
            url="https://example.com/invite",
            email_sent=False,
            existing_user=False,
        )
        self.calls: list[str] = []

    def create_invite_link(self, email: str) -> InviteLinkResult:
        self.calls.append(email)
        return self.result


def make_settings(environment: str = "test") -> Settings:
    return Settings(
        _env_file=None,
        environment=environment,
        supabase_url="https://test.supabase.co",
        supabase_service_role_key="service-role-key",
        frontend_url="http://localhost:3000",
    )


def bootstrap_org(db: Session, owner: SyntheticUser) -> uuid.UUID:
    as_user(db, owner)
    organization = service.create_organization(
        db,
        auth_user(owner),
        OrganizationCreate(name="Clínica Aurora", crp_number="12345", crp_uf="SP"),
    )
    return organization.id


def add_member(
    db: Session,
    owner: SyntheticUser,
    member: SyntheticUser,
    *,
    role: str = "psychologist",
) -> uuid.UUID:
    as_user(db, owner)
    invite = service.create_invite(
        db,
        auth_user(owner),
        _owner_org_id(db, owner),
        InviteCreate(email=member.email, role=role),
        FakeAdminClient(),
        make_settings(),
    )
    as_user(db, member)
    service.accept_invite(db, auth_user(member), invite.id)
    return invite.id


def _owner_org_id(db: Session, owner: SyntheticUser) -> uuid.UUID:
    org_id: uuid.UUID = db.execute(
        text("select organization_id from memberships where user_id = :user"),
        {"user": owner.id},
    ).scalar_one()
    return org_id


def test_get_me_bootstraps_user_and_onboarding(db: Session) -> None:
    ana = make_user("ana")
    as_user(db, ana)

    response = identity_service.get_me(db, auth_user(ana))

    assert response.user is not None
    assert response.user.email == ana.email
    assert response.user.full_name == ana.full_name
    assert response.user.crp_number is None
    assert response.memberships == []
    assert response.pending_invites == []
    assert response.needs_onboarding is True

    as_admin(db)
    assert db.execute(text("select count(*) from users")).scalar() == 1


def test_get_me_returns_membership_and_pending_invite(db: Session) -> None:
    ana = make_user("ana")
    bia = make_user("bia")
    org_id = bootstrap_org(db, ana)

    as_user(db, ana)
    service.create_invite(
        db,
        auth_user(ana),
        org_id,
        InviteCreate(email=bia.email, role="psychologist"),
        FakeAdminClient(),
        make_settings(),
    )

    as_user(db, bia)
    pending = identity_service.get_me(db, auth_user(bia))
    assert pending.needs_onboarding is False
    assert len(pending.pending_invites) == 1
    assert pending.pending_invites[0].organization_name == "Clínica Aurora"
    assert pending.pending_invites[0].role == "psychologist"

    service.accept_invite(db, auth_user(bia), pending.pending_invites[0].id)

    accepted = identity_service.get_me(db, auth_user(bia))
    assert accepted.needs_onboarding is False
    assert accepted.pending_invites == []
    assert len(accepted.memberships) == 1
    assert accepted.memberships[0].organization_id == org_id
    assert accepted.memberships[0].role == "psychologist"

    as_user(db, ana)
    owner_view = identity_service.get_me(db, auth_user(ana))
    assert owner_view.needs_onboarding is False
    assert owner_view.memberships[0].role == "owner"


def test_update_me_keeps_crp_pair(db: Session) -> None:
    ana = make_user("ana")
    as_user(db, ana)

    updated = identity_service.update_me(
        db,
        auth_user(ana),
        UpdateMeRequest(full_name="Ana Souza", crp_number="12345", crp_uf="SP"),
    )
    assert updated.full_name == "Ana Souza"
    assert updated.crp_number == "12345"
    assert updated.crp_uf == "SP"

    renamed = identity_service.update_me(
        db,
        auth_user(ana),
        UpdateMeRequest(full_name="Dra. Ana Souza"),
    )
    assert renamed.full_name == "Dra. Ana Souza"
    assert renamed.crp_number == "12345"
    assert renamed.crp_uf == "SP"


def test_create_organization_records_audit_event(db: Session) -> None:
    ana = make_user("ana")
    as_user(db, ana)

    organization = service.create_organization(
        db,
        auth_user(ana),
        OrganizationCreate(name="Clínica Aurora", crp_number="12345", crp_uf="SP"),
    )

    assert organization.slug == "clinica-aurora"
    events = db.execute(text("select action, actor_id, organization_id from audit_events")).all()
    assert events == [("organization.created", ana.id, organization.id)]


def test_update_organization_requires_admin(db: Session) -> None:
    ana = make_user("ana")
    bia = make_user("bia")
    org_id = bootstrap_org(db, ana)
    add_member(db, ana, bia)

    as_user(db, bia)
    with pytest.raises(ApiError) as exc:
        service.update_organization(
            db,
            auth_user(bia),
            org_id,
            OrganizationUpdate(name="Nome Indevido"),
        )
    assert exc.value.status_code == 403

    as_user(db, ana)
    updated = service.update_organization(
        db,
        auth_user(ana),
        org_id,
        OrganizationUpdate(name="Clínica Renovada"),
    )
    assert updated.name == "Clínica Renovada"
    assert (
        db.execute(
            text("select count(*) from audit_events where action = 'organization.updated'")
        ).scalar()
        == 1
    )


def test_list_members_and_change_role(db: Session) -> None:
    ana = make_user("ana")
    bia = make_user("bia")
    org_id = bootstrap_org(db, ana)
    add_member(db, ana, bia)

    as_user(db, ana)
    members = service.list_members(db, auth_user(ana), org_id)
    assert len(members) == 2
    bia_member = next(member for member in members if member.user_id == bia.id)
    assert bia_member.role == "psychologist"

    promoted = service.change_member_role(
        db,
        auth_user(ana),
        org_id,
        bia.id,
        MemberRoleUpdate(role="admin"),
    )
    assert promoted.role == "admin"
    assert (
        db.execute(
            text("select count(*) from audit_events where action = 'membership.role_changed'")
        ).scalar()
        == 1
    )

    with pytest.raises(ApiError) as owner_error:
        service.change_member_role(
            db,
            auth_user(ana),
            org_id,
            ana.id,
            MemberRoleUpdate(role="admin"),
        )
    assert owner_error.value.status_code == 409

    with pytest.raises(ApiError) as missing_error:
        service.change_member_role(
            db,
            auth_user(ana),
            org_id,
            uuid.uuid4(),
            MemberRoleUpdate(role="admin"),
        )
    assert missing_error.value.status_code == 404

    as_user(db, bia)
    as_admin_org = service.list_invites(db, auth_user(bia), org_id)
    assert as_admin_org == []


def test_remove_member_and_protect_owner(db: Session) -> None:
    ana = make_user("ana")
    bia = make_user("bia")
    org_id = bootstrap_org(db, ana)
    add_member(db, ana, bia)

    as_user(db, ana)
    service.remove_member(db, auth_user(ana), org_id, bia.id)
    assert [member.user_id for member in service.list_members(db, auth_user(ana), org_id)] == [
        ana.id
    ]
    assert (
        db.execute(
            text("select count(*) from audit_events where action = 'membership.removed'")
        ).scalar()
        == 1
    )

    with pytest.raises(ApiError) as owner_error:
        service.remove_member(db, auth_user(ana), org_id, ana.id)
    assert owner_error.value.status_code == 409

    with pytest.raises(ApiError) as missing_error:
        service.remove_member(db, auth_user(ana), org_id, uuid.uuid4())
    assert missing_error.value.status_code == 404

    as_user(db, bia)
    with pytest.raises(ApiError) as access_error:
        service.list_members(db, auth_user(bia), org_id)
    assert access_error.value.status_code == 404


def test_invite_management(db: Session) -> None:
    ana = make_user("ana")
    bia = make_user("bia")
    org_id = bootstrap_org(db, ana)
    admin_client = FakeAdminClient()

    as_user(db, ana)
    created = service.create_invite(
        db,
        auth_user(ana),
        org_id,
        InviteCreate(email="Bia@example.com", role="psychologist"),
        admin_client,
        make_settings(),
    )
    assert created.email == bia.email
    assert created.invite_url == "https://example.com/invite"
    assert admin_client.calls == [bia.email]

    invites = service.list_invites(db, auth_user(ana), org_id)
    assert len(invites) == 1

    with pytest.raises(ApiError) as duplicate:
        service.create_invite(
            db,
            auth_user(ana),
            org_id,
            InviteCreate(email=bia.email, role="psychologist"),
            admin_client,
            make_settings(),
        )
    assert duplicate.value.status_code == 409

    as_user(db, bia)
    service.accept_invite(db, auth_user(bia), created.id)

    as_user(db, ana)
    with pytest.raises(ApiError) as already_member:
        service.create_invite(
            db,
            auth_user(ana),
            org_id,
            InviteCreate(email=bia.email, role="admin"),
            admin_client,
            make_settings(),
        )
    assert already_member.value.status_code == 409

    with pytest.raises(ApiError) as accepted_invite:
        service.revoke_invite(db, auth_user(ana), org_id, created.id)
    assert accepted_invite.value.status_code == 409

    pending = service.create_invite(
        db,
        auth_user(ana),
        org_id,
        InviteCreate(email="caio@example.com", role="admin"),
        admin_client,
        make_settings(),
    )
    service.revoke_invite(db, auth_user(ana), org_id, pending.id)
    assert service.list_invites(db, auth_user(ana), org_id) == []
    assert (
        db.execute(
            text("select count(*) from audit_events where action = 'invite.revoked'")
        ).scalar()
        == 1
    )

    with pytest.raises(ApiError) as revoked:
        service.revoke_invite(db, auth_user(ana), org_id, pending.id)
    assert revoked.value.status_code == 409

    with pytest.raises(ApiError) as missing:
        service.revoke_invite(db, auth_user(ana), org_id, uuid.uuid4())
    assert missing.value.status_code == 404


def test_invite_link_hidden_in_production(db: Session) -> None:
    ana = make_user("ana")
    org_id = bootstrap_org(db, ana)

    as_user(db, ana)
    created = service.create_invite(
        db,
        auth_user(ana),
        org_id,
        InviteCreate(email="bia@example.com", role="psychologist"),
        FakeAdminClient(),
        make_settings(environment="production"),
    )

    assert created.invite_url is None


def test_accept_invite_rejects_wrong_email(db: Session) -> None:
    ana = make_user("ana")
    bia = make_user("bia")
    caio = make_user("caio")
    org_id = bootstrap_org(db, ana)

    as_user(db, ana)
    invite = service.create_invite(
        db,
        auth_user(ana),
        org_id,
        InviteCreate(email=bia.email, role="psychologist"),
        FakeAdminClient(),
        make_settings(),
    )

    as_user(db, caio)
    with pytest.raises(ApiError) as exc, db.begin_nested():
        service.accept_invite(db, auth_user(caio), invite.id)
    assert exc.value.status_code == 403


def test_accept_invite_rejects_expired_invite(db: Session) -> None:
    ana = make_user("ana")
    bia = make_user("bia")
    org_id = bootstrap_org(db, ana)

    as_user(db, ana)
    invite = service.create_invite(
        db,
        auth_user(ana),
        org_id,
        InviteCreate(email=bia.email, role="psychologist"),
        FakeAdminClient(),
        make_settings(),
    )
    db.execute(
        text("update invites set expires_at = now() - interval '1 day' where id = :id"),
        {"id": invite.id},
    )

    as_user(db, bia)
    with pytest.raises(ApiError) as exc, db.begin_nested():
        service.accept_invite(db, auth_user(bia), invite.id)
    assert exc.value.status_code == 409


def test_accept_invite_rejects_revoked_invite(db: Session) -> None:
    ana = make_user("ana")
    bia = make_user("bia")
    org_id = bootstrap_org(db, ana)

    as_user(db, ana)
    invite = service.create_invite(
        db,
        auth_user(ana),
        org_id,
        InviteCreate(email=bia.email, role="psychologist"),
        FakeAdminClient(),
        make_settings(),
    )
    service.revoke_invite(db, auth_user(ana), org_id, invite.id)

    as_user(db, bia)
    with pytest.raises(ApiError) as exc, db.begin_nested():
        service.accept_invite(db, auth_user(bia), invite.id)
    assert exc.value.status_code == 409


def test_accept_invite_missing_returns_not_found(db: Session) -> None:
    ana = make_user("ana")
    as_user(db, ana)

    with pytest.raises(ApiError) as exc, db.begin_nested():
        service.accept_invite(db, auth_user(ana), uuid.uuid4())
    assert exc.value.status_code == 404


def test_accept_invite_records_audit_event(db: Session) -> None:
    ana = make_user("ana")
    bia = make_user("bia")
    org_id = bootstrap_org(db, ana)

    as_user(db, ana)
    invite = service.create_invite(
        db,
        auth_user(ana),
        org_id,
        InviteCreate(email=bia.email, role="psychologist"),
        FakeAdminClient(),
        make_settings(),
    )

    as_user(db, bia)
    response = service.accept_invite(db, auth_user(bia), invite.id)
    assert response.organization_id == org_id
    assert response.role == "psychologist"

    as_user(db, ana)
    events = db.execute(
        text("select action, resource_id from audit_events where action = 'invite.accepted'")
    ).all()
    assert events == [("invite.accepted", str(invite.id))]


def test_psychologist_cannot_manage_invites(db: Session) -> None:
    ana = make_user("ana")
    bia = make_user("bia")
    org_id = bootstrap_org(db, ana)
    add_member(db, ana, bia)

    as_user(db, bia)
    with pytest.raises(ApiError) as exc:
        service.list_invites(db, auth_user(bia), org_id)
    assert exc.value.status_code == 403


def test_cross_organization_access_returns_not_found(db: Session) -> None:
    ana = make_user("ana")
    bia = make_user("bia")
    ana_org = bootstrap_org(db, ana)

    as_user(db, bia)
    bootstrap_org(db, bia)

    with pytest.raises(ApiError) as exc:
        service.list_members(db, auth_user(bia), ana_org)
    assert exc.value.status_code == 404
