import uuid

import pytest
from sqlalchemy import text
from sqlalchemy.exc import DBAPIError, IntegrityError
from sqlalchemy.orm import Session

from tests.integration.helpers import (
    accept_invite,
    as_admin,
    as_anon,
    as_user,
    create_org,
    insert_invite,
    make_user,
    scalar,
)


def test_all_tenant_tables_have_rls_enabled(db: Session) -> None:
    as_admin(db)

    rows = db.execute(
        text(
            """
            select relname, relrowsecurity
            from pg_class
            where relname in (
                'organizations',
                'users',
                'memberships',
                'invites',
                'audit_events',
                'assessments'
            )
            order by relname
            """
        )
    ).all()

    assert len(rows) == 6
    assert all(enabled for _, enabled in rows)


def test_organization_bootstrap_and_isolation(db: Session) -> None:
    ana = make_user("ana")
    bia = make_user("bia")

    as_user(db, ana)
    org_id = create_org(db)

    assert db.execute(text("select name from organizations")).scalars().all() == ["Clínica Aurora"]
    assert db.execute(text("select role, status from memberships")).all() == [("owner", "active")]
    assert scalar(db, "select crp_number from users where id = :id", id=ana.id) == "12345"
    assert scalar(db, "select crp_uf from users where id = :id", id=ana.id) == "SP"

    as_user(db, bia)

    assert db.execute(text("select count(*) from organizations")).scalar() == 0
    assert db.execute(text("select count(*) from memberships")).scalar() == 0
    assert scalar(db, "select app.is_org_member(:org)", org=org_id) is False
    assert scalar(db, "select app.is_org_admin(:org)", org=org_id) is False


def test_cross_tenant_isolation(db: Session) -> None:
    ana = make_user("ana")
    bia = make_user("bia")

    as_user(db, ana)
    ana_org = create_org(db, name="Clínica Ana", slug="clinica-ana")

    as_user(db, bia)
    bia_org = create_org(db, name="Clínica Bia", slug="clinica-bia")

    assert db.execute(text("select name from organizations")).scalars().all() == ["Clínica Bia"]

    as_user(db, ana)

    assert db.execute(text("select name from organizations")).scalars().all() == ["Clínica Ana"]
    assert scalar(db, "select app.is_org_member(:org)", org=bia_org) is False
    assert scalar(db, "select app.shares_org_with(:id)", id=bia.id) is False
    assert db.execute(text("select count(*) from users")).scalar() == 1

    as_admin(db)
    assert db.execute(text("select count(*) from organizations")).scalar() == 2
    assert db.execute(text("select count(*) from memberships")).scalar() == 2
    assert ana_org != bia_org


def test_anon_cannot_read_tenant_data(db: Session) -> None:
    as_anon(db)

    with pytest.raises(DBAPIError):
        db.execute(text("select * from organizations"))


def test_member_can_read_but_not_manage_organization(db: Session) -> None:
    ana = make_user("ana")
    bia = make_user("bia")

    as_user(db, ana)
    org_id = create_org(db)
    invite_id = insert_invite(db, organization_id=org_id, email=bia.email, created_by=ana.id)

    as_user(db, bia)
    accept_invite(db, invite_id)

    assert db.execute(text("select name from organizations")).scalars().all() == ["Clínica Aurora"]
    updated = db.execute(
        text("update organizations set name = 'Invadida' where id = :id"),
        {"id": org_id},
    )
    assert updated.rowcount == 0

    with pytest.raises(DBAPIError):
        db.execute(
            text(
                """
                insert into invites (id, organization_id, email, role, expires_at)
                values (
                  gen_random_uuid(), :org, 'outra@example.com', 'psychologist',
                  now() + interval '7 days'
                )
                """
            ),
            {"org": org_id},
        )


def test_owner_cannot_be_demoted(db: Session) -> None:
    ana = make_user("ana")

    as_user(db, ana)
    org_id = create_org(db)

    with pytest.raises(DBAPIError, match="cannot_change_owner"):
        db.execute(
            text("update memberships set role = 'admin' where organization_id = :org"),
            {"org": org_id},
        )


def test_owner_cannot_be_removed(db: Session) -> None:
    ana = make_user("ana")

    as_user(db, ana)
    org_id = create_org(db)

    with pytest.raises(DBAPIError, match="cannot_remove_owner"):
        db.execute(
            text("delete from memberships where organization_id = :org"),
            {"org": org_id},
        )


def test_member_cannot_be_promoted_to_owner(db: Session) -> None:
    ana = make_user("ana")
    bia = make_user("bia")

    as_user(db, ana)
    org_id = create_org(db)
    invite_id = insert_invite(db, organization_id=org_id, email=bia.email, created_by=ana.id)

    as_user(db, bia)
    accept_invite(db, invite_id)

    as_user(db, ana)
    with pytest.raises(DBAPIError, match="cannot_promote_to_owner"):
        db.execute(
            text(
                """
                update memberships
                set role = 'owner'
                where organization_id = :org and user_id = :user
                """
            ),
            {"org": org_id, "user": bia.id},
        )


def test_invite_is_visible_only_to_admin_and_invitee(db: Session) -> None:
    ana = make_user("ana")
    bia = make_user("bia")
    caio = make_user("caio")

    as_user(db, ana)
    org_id = create_org(db)
    insert_invite(db, organization_id=org_id, email=bia.email, created_by=ana.id)

    assert db.execute(text("select count(*) from invites")).scalar() == 1

    as_user(db, bia)
    assert db.execute(text("select email from invites")).scalars().all() == [bia.email]
    updated = db.execute(text("update invites set revoked_at = now()"))
    assert updated.rowcount == 0

    as_user(db, caio)
    assert db.execute(text("select count(*) from invites")).scalar() == 0


def test_invite_acceptance_creates_membership(db: Session) -> None:
    ana = make_user("ana")
    bia = make_user("bia")

    as_user(db, ana)
    org_id = create_org(db)
    invite_id = insert_invite(db, organization_id=org_id, email=bia.email, created_by=ana.id)

    as_user(db, bia)
    accepted_org = accept_invite(db, invite_id)

    assert accepted_org == org_id
    assert db.execute(text("select name from organizations")).scalars().all() == ["Clínica Aurora"]
    assert db.execute(
        text("select role from memberships where user_id = :id"), {"id": bia.id}
    ).scalars().all() == ["psychologist"]

    with pytest.raises(DBAPIError, match="invite_already_accepted"):
        accept_invite(db, invite_id)


def test_invite_cannot_be_accepted_by_another_email(db: Session) -> None:
    ana = make_user("ana")
    bia = make_user("bia")
    caio = make_user("caio")

    as_user(db, ana)
    org_id = create_org(db)
    invite_id = insert_invite(db, organization_id=org_id, email=bia.email, created_by=ana.id)

    as_user(db, caio)
    with pytest.raises(DBAPIError, match="invite_email_mismatch"):
        accept_invite(db, invite_id)


def test_psychologist_cannot_create_invite(db: Session) -> None:
    ana = make_user("ana")
    bia = make_user("bia")

    as_user(db, ana)
    org_id = create_org(db)
    invite_id = insert_invite(db, organization_id=org_id, email=bia.email, created_by=ana.id)

    as_user(db, bia)
    accept_invite(db, invite_id)

    with pytest.raises(DBAPIError):
        db.execute(
            text(
                """
                insert into invites (id, organization_id, email, role, expires_at)
                values (
                  gen_random_uuid(), :org, 'novo@example.com', 'psychologist',
                  now() + interval '7 days'
                )
                """
            ),
            {"org": org_id},
        )


def test_audit_events_are_append_only(db: Session) -> None:
    ana = make_user("ana")

    as_user(db, ana)
    org_id = create_org(db)
    db.execute(
        text(
            """
            insert into audit_events (id, organization_id, actor_id, action, resource_type)
            values (gen_random_uuid(), :org, :actor, 'test.event', 'test')
            """
        ),
        {"org": org_id, "actor": ana.id},
    )

    assert db.execute(text("select count(*) from audit_events")).scalar() == 1

    with pytest.raises(DBAPIError), db.begin_nested():
        db.execute(text("update audit_events set action = 'changed'"))

    with pytest.raises(DBAPIError), db.begin_nested():
        db.execute(text("delete from audit_events"))


def test_audit_event_requires_actor_and_membership(db: Session) -> None:
    ana = make_user("ana")
    bia = make_user("bia")

    as_user(db, ana)
    org_id = create_org(db)

    as_user(db, bia)
    with pytest.raises(DBAPIError):
        db.execute(
            text(
                """
                insert into audit_events (id, organization_id, actor_id, action, resource_type)
                values (gen_random_uuid(), :org, :actor, 'test.event', 'test')
                """
            ),
            {"org": org_id, "actor": bia.id},
        )


def test_crp_constraints(db: Session) -> None:
    as_admin(db)
    user_id = uuid.uuid4()

    with pytest.raises(IntegrityError), db.begin_nested():
        db.execute(
            text(
                """
                    insert into users (id, email, crp_number, crp_uf, status)
                    values (:id, 'invalido@example.com', '12345', 'XX', 'active')
                    """
            ),
            {"id": user_id},
        )

    with pytest.raises(IntegrityError), db.begin_nested():
        db.execute(
            text(
                """
                    insert into users (id, email, crp_number, crp_uf, status)
                    values (:id, 'invalido@example.com', '12', 'SP', 'active')
                    """
            ),
            {"id": user_id},
        )


def test_create_organization_rejects_invalid_crp(db: Session) -> None:
    ana = make_user("ana")
    as_user(db, ana)

    with pytest.raises(DBAPIError, match="invalid_crp_number"), db.begin_nested():
        create_org(db, crp_number="12")

    with pytest.raises(DBAPIError, match="invalid_crp_uf"), db.begin_nested():
        create_org(db, crp_uf="XX")


def test_slug_collision_receives_suffix(db: Session) -> None:
    ana = make_user("ana")
    as_user(db, ana)

    first = create_org(db, name="Clínica Aurora", slug="clinica-aurora")
    second = create_org(db, name="Clínica Aurora", slug="clinica-aurora")

    slugs = db.execute(text("select slug from organizations order by slug")).scalars().all()
    assert first != second
    assert len(slugs) == 2
    assert slugs[0] == "clinica-aurora"
    assert slugs[1].startswith("clinica-aurora-")


def test_one_owner_per_organization(db: Session) -> None:
    ana = make_user("ana")
    caio = make_user("caio")

    as_user(db, ana)
    org_id = create_org(db)

    as_admin(db)
    db.execute(
        text("insert into users (id, email, status) values (:id, :email, 'active')"),
        {"id": caio.id, "email": caio.email},
    )

    with pytest.raises(IntegrityError), db.begin_nested():
        db.execute(
            text(
                """
                    insert into memberships (id, organization_id, user_id, role, status)
                    values (gen_random_uuid(), :org, :user, 'owner', 'active')
                    """
            ),
            {"org": org_id, "user": caio.id},
        )


def test_user_cannot_read_or_update_other_user(db: Session) -> None:
    ana = make_user("ana")
    bia = make_user("bia")

    as_user(db, ana)
    create_org(db)

    as_admin(db)
    db.execute(
        text("insert into users (id, email, status) values (:id, :email, 'active')"),
        {"id": bia.id, "email": bia.email},
    )

    as_user(db, ana)
    assert (
        db.execute(text("select count(*) from users where id = :id"), {"id": bia.id}).scalar() == 0
    )
    updated = db.execute(
        text("update users set full_name = 'Invadido' where id = :id"),
        {"id": bia.id},
    )
    assert updated.rowcount == 0


def test_clinical_tables_have_rls_enabled(db: Session) -> None:
    as_admin(db)

    rows = db.execute(
        text(
            """
            select relname, relrowsecurity
            from pg_class
            where relname in (
              'patients', 'consents', 'cases',
              'document_templates', 'documents', 'document_versions'
            )
            order by relname
            """
        )
    ).all()

    assert len(rows) == 6
    assert all(enabled for _, enabled in rows)


def test_clinical_data_is_isolated_between_tenants(db: Session) -> None:
    ana = make_user("ana")
    bia = make_user("bia")

    as_user(db, ana)
    ana_org = create_org(db, name="Clinica Ana", slug="clinica-ana")
    ana_patient = db.execute(
        text(
            """
            insert into patients 
                (id, organization_id, full_name, birth_date, status, created_by)
            values (gen_random_uuid(), :org, 'Paciente Ana', '1990-01-01', 'active', :user)
            returning id
            """
        ),
        {"org": ana_org, "user": ana.id},
    ).scalar_one()

    as_user(db, bia)
    bia_org = create_org(db, name="Clinica Bia", slug="clinica-bia")

    assert db.execute(text("select count(*) from patients")).scalar() == 0
    assert db.execute(text("select count(*) from cases")).scalar() == 0
    assert db.execute(text("select count(*) from documents")).scalar() == 0

    with pytest.raises(DBAPIError), db.begin_nested():
        db.execute(
            text(
                """
                    insert into patients
                    (id, organization_id, full_name, birth_date, status, created_by)
                    values (
                      gen_random_uuid(), :org, 'Paciente Invasor',
                      '1990-01-01', 'active', :user
                    )
                    """
            ),
            {"org": ana_org, "user": bia.id},
        )

    as_user(db, ana)
    assert db.execute(text("select count(*) from patients")).scalar() == 1
    assert scalar(db, "select app.is_org_member(:org)", org=bia_org) is False
    assert ana_patient is not None


def test_anon_cannot_read_clinical_tables(db: Session) -> None:
    as_anon(db)

    for table in ("patients", "consents", "cases", "documents", "document_versions"):
        with pytest.raises(DBAPIError), db.begin_nested():
            db.execute(text(f"select * from {table}"))
