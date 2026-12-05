import uuid
from datetime import date

import pytest
from app.core.errors import ApiError
from app.modules.cases import service as cases_service
from app.modules.cases.schemas import CaseCreate, CaseUpdate
from app.modules.documents import service as documents_service
from app.modules.documents.schemas import (
    DocumentContentInput,
    DocumentCreate,
    DocumentSections,
    DocumentUpdate,
)
from app.modules.patients import service as patients_service
from app.modules.patients.schemas import ConsentCreate, PatientCreate, PatientUpdate
from sqlalchemy import text
from sqlalchemy.orm import Session

from tests.integration.helpers import (
    SyntheticUser,
    accept_invite,
    as_user,
    auth_user,
    create_org,
    insert_invite,
    make_user,
    scalar,
)

DEMO_TEMPLATE_CODE = "laudo_neuropsicologico_adulto_v1"
SYNTHETIC_CONTENT = {
    "motivo": "Avaliação neuropsicológica demonstrativa solicitada pela escola.",
    "procedimentos": "Entrevista inicial e instrumentos fictícios aplicados em sessão.",
    "resultados": "Resultados sintéticos, sem qualquer dado de paciente real.",
    "interpretacao": "Interpretação autoral demonstrativa para validar o fluxo.",
    "conclusao": "Considerações finais sintéticas do laudo demonstrativo.",
    "referencias": "",
}


def bootstrap(db: Session, user: SyntheticUser, *, name: str = "Clínica Aurora") -> uuid.UUID:
    as_user(db, user)
    slug = f"{name.lower().replace(' ', '-')}-{uuid.uuid4().hex[:6]}"
    organization_id: uuid.UUID = create_org(db, name=name, slug=slug)
    return organization_id


def demo_template_id(db: Session) -> uuid.UUID:
    value = scalar(
        db,
        "select id from document_templates where code = :code order by version desc limit 1",
        code=DEMO_TEMPLATE_CODE,
    )
    assert value is not None
    template_id: uuid.UUID = value
    return template_id


def create_patient(db: Session, user: SyntheticUser, organization_id: uuid.UUID) -> uuid.UUID:
    patient = patients_service.create_patient(
        db,
        auth_user(user),
        organization_id,
        PatientCreate(
            full_name="Paciente Sintético Alfa",
            birth_date=date(1990, 1, 1),
            email="paciente@example.com",
            phone="11999990000",
        ),
    )
    return patient.id


def grant_consent(
    db: Session,
    user: SyntheticUser,
    organization_id: uuid.UUID,
    patient_id: uuid.UUID,
) -> uuid.UUID:
    consent = patients_service.grant_consent(
        db,
        auth_user(user),
        organization_id,
        patient_id,
        ConsentCreate(version="2026-12-05"),
    )
    return consent.id


def create_case(
    db: Session,
    user: SyntheticUser,
    organization_id: uuid.UUID,
    patient_id: uuid.UUID,
) -> uuid.UUID:
    case = cases_service.create_case(
        db,
        auth_user(user),
        organization_id,
        CaseCreate(patient_id=patient_id, title="Avaliação neuropsicológica"),
    )
    return case.id


def content_input(
    *, place: str = "São Paulo", document_date: date | None = None
) -> DocumentContentInput:
    return DocumentContentInput(
        sections=DocumentSections(**SYNTHETIC_CONTENT),
        place=place,
        date=document_date or date(2026, 12, 5),
    )


def create_document(
    db: Session,
    user: SyntheticUser,
    organization_id: uuid.UUID,
    case_id: uuid.UUID,
) -> uuid.UUID:
    document = documents_service.create_document(
        db,
        auth_user(user),
        organization_id,
        DocumentCreate(
            case_id=case_id,
            template_id=demo_template_id(db),
            content=content_input(),
        ),
    )
    return document.id


def setup_document(
    db: Session,
    user: SyntheticUser,
    organization_id: uuid.UUID,
) -> tuple[uuid.UUID, uuid.UUID, uuid.UUID]:
    patient_id = create_patient(db, user, organization_id)
    grant_consent(db, user, organization_id, patient_id)
    case_id = create_case(db, user, organization_id, patient_id)
    document_id = create_document(db, user, organization_id, case_id)
    return patient_id, case_id, document_id


def test_patient_and_consent_lifecycle(db: Session) -> None:
    ana = make_user("ana")
    organization_id = bootstrap(db, ana)

    created = patients_service.create_patient(
        db,
        auth_user(ana),
        organization_id,
        PatientCreate(full_name="  Paciente Sintético Alfa  ", birth_date=date(1990, 1, 1)),
    )
    assert created.full_name == "Paciente Sintético Alfa"
    assert created.active_consent is None

    listed = patients_service.list_patients(db, auth_user(ana), organization_id, query="sintético")
    assert [patient.id for patient in listed] == [created.id]

    updated = patients_service.update_patient(
        db,
        auth_user(ana),
        organization_id,
        created.id,
        PatientUpdate(email="novo@example.com", phone="1133334444"),
    )
    assert updated.email == "novo@example.com"
    assert updated.phone == "1133334444"

    consent = patients_service.grant_consent(
        db,
        auth_user(ana),
        organization_id,
        created.id,
        ConsentCreate(version="2026-12-05"),
    )
    assert consent.type == "document_generation"
    assert consent.revoked_at is None

    detail = patients_service.get_patient_detail(db, auth_user(ana), organization_id, created.id)
    assert detail.active_consent is not None
    assert detail.active_consent.id == consent.id

    with pytest.raises(ApiError) as duplicate:
        patients_service.grant_consent(
            db,
            auth_user(ana),
            organization_id,
            created.id,
            ConsentCreate(version="2026-12-05"),
        )
    assert duplicate.value.status_code == 409

    revoked = patients_service.revoke_consent(
        db,
        auth_user(ana),
        organization_id,
        created.id,
        consent.id,
    )
    assert revoked.revoked_at is not None

    with pytest.raises(ApiError) as repeated:
        patients_service.revoke_consent(
            db,
            auth_user(ana),
            organization_id,
            created.id,
            consent.id,
        )
    assert repeated.value.status_code == 409

    refreshed = patients_service.get_patient_detail(db, auth_user(ana), organization_id, created.id)
    assert refreshed.active_consent is None

    actions = (
        db.execute(
            text(
                "select action from audit_events where organization_id = :org order by created_at"
            ),
            {"org": organization_id},
        )
        .scalars()
        .all()
    )
    assert "patient.created" in actions
    assert "patient.updated" in actions
    assert "consent.granted" in actions
    assert "consent.revoked" in actions


def test_patient_validation_and_cross_tenant_isolation(db: Session) -> None:
    ana = make_user("ana")
    bia = make_user("bia")
    ana_org = bootstrap(db, ana, name="Clínica Ana")
    bia_org = bootstrap(db, bia, name="Clínica Bia")

    as_user(db, ana)
    patient_id = create_patient(db, ana, ana_org)

    as_user(db, bia)
    assert patients_service.list_patients(db, auth_user(bia), bia_org) == []
    with pytest.raises(ApiError) as missing:
        patients_service.get_patient_detail(db, auth_user(bia), bia_org, patient_id)
    assert missing.value.status_code == 404

    with pytest.raises(ApiError) as other_org:
        patients_service.get_patient_detail(db, auth_user(bia), ana_org, patient_id)
    assert other_org.value.status_code in (403, 404)


def test_case_lifecycle_and_document_count(db: Session) -> None:
    ana = make_user("ana")
    organization_id = bootstrap(db, ana)
    patient_id = create_patient(db, ana, organization_id)
    grant_consent(db, ana, organization_id, patient_id)

    case = cases_service.create_case(
        db,
        auth_user(ana),
        organization_id,
        CaseCreate(patient_id=patient_id, title="Avaliação inicial"),
    )
    assert case.status == "open"
    assert case.patient_name == "Paciente Sintético Alfa"

    renamed = cases_service.update_case(
        db,
        auth_user(ana),
        organization_id,
        case.id,
        CaseUpdate(title="Avaliação revista"),
    )
    assert renamed.title == "Avaliação revista"

    listed = cases_service.list_cases(db, auth_user(ana), organization_id, patient_id=patient_id)
    assert [item.id for item in listed] == [case.id]

    closed = cases_service.close_case(db, auth_user(ana), organization_id, case.id)
    assert closed.status == "closed"
    assert closed.closed_at is not None

    with pytest.raises(ApiError) as closed_again:
        cases_service.close_case(db, auth_user(ana), organization_id, case.id)
    assert closed_again.value.status_code == 409

    reopened = cases_service.reopen_case(db, auth_user(ana), organization_id, case.id)
    assert reopened.status == "open"
    assert reopened.closed_at is None

    with pytest.raises(ApiError) as open_again:
        cases_service.reopen_case(db, auth_user(ana), organization_id, case.id)
    assert open_again.value.status_code == 409

    actions = (
        db.execute(
            text("select action from audit_events where resource_id = :resource"),
            {"resource": str(case.id)},
        )
        .scalars()
        .all()
    )
    assert actions == ["case.created", "case.updated", "case.closed", "case.reopened"]


def test_create_document_requires_crp(db: Session) -> None:
    ana = make_user("ana")
    organization_id = bootstrap(db, ana)
    patient_id = create_patient(db, ana, organization_id)
    grant_consent(db, ana, organization_id, patient_id)
    case_id = create_case(db, ana, organization_id, patient_id)

    invited = make_user("semcrp")
    invite_id = insert_invite(
        db,
        organization_id=organization_id,
        email=invited.email,
        created_by=ana.id,
    )
    as_user(db, invited)
    accept_invite(db, invite_id)

    with pytest.raises(ApiError) as error:
        documents_service.create_document(
            db,
            auth_user(invited),
            organization_id,
            DocumentCreate(
                case_id=case_id,
                template_id=demo_template_id(db),
                content=content_input(),
            ),
        )
    assert error.value.status_code == 403
    assert error.value.code == "crp_required"


def test_document_create_version_and_export(db: Session) -> None:
    ana = make_user("ana")
    organization_id = bootstrap(db, ana)
    patient_id, case_id, document_id = setup_document(db, ana, organization_id)

    template_id = demo_template_id(db)
    templates = documents_service.list_templates(db, auth_user(ana), organization_id)
    assert [template.id for template in templates] == [template_id]
    assert templates[0].is_system is True

    listed = documents_service.list_documents(db, auth_user(ana), organization_id, case_id=case_id)
    assert [document.id for document in listed] == [document_id]
    assert listed[0].reference_code.startswith("LAU-")

    detail = documents_service.get_document(db, auth_user(ana), organization_id, document_id)
    assert detail.current_version_no == 1
    assert detail.current_version.content.patient.full_name == "Paciente Sintético Alfa"
    assert detail.current_version.content.professional.crp == "12345/SP"
    assert len(detail.current_version.content_hash) == 64
    assert detail.title == "Laudo — Paciente Sintético Alfa"

    updated = documents_service.update_document(
        db,
        auth_user(ana),
        organization_id,
        document_id,
        DocumentUpdate(content=content_input(place="Campinas")),
    )
    assert updated.current_version_no == 2
    assert updated.current_version.content.place == "Campinas"
    assert updated.current_version.content_hash != detail.current_version.content_hash

    unchanged = documents_service.update_document(
        db,
        auth_user(ana),
        organization_id,
        document_id,
        DocumentUpdate(content=content_input(place="Campinas")),
    )
    assert unchanged.current_version_no == 2

    renamed = documents_service.update_document(
        db,
        auth_user(ana),
        organization_id,
        document_id,
        DocumentUpdate(title="Laudo revisado", content=content_input(place="Campinas")),
    )
    assert renamed.title == "Laudo revisado"
    assert renamed.current_version_no == 2

    payload, filename, media_type = documents_service.export_document(
        db,
        auth_user(ana),
        organization_id,
        document_id,
        fmt="docx",
    )
    assert payload.startswith(b"PK")
    assert filename == f"laudo-{str(document_id)[:8]}.docx"
    assert media_type.endswith("wordprocessingml.document")

    with pytest.raises(ApiError) as invalid_format:
        documents_service.export_document(
            db,
            auth_user(ana),
            organization_id,
            document_id,
            fmt="txt",
        )
    assert invalid_format.value.status_code == 400

    actions = (
        db.execute(
            text("select action from audit_events where resource_id = :resource"),
            {"resource": str(document_id)},
        )
        .scalars()
        .all()
    )
    assert actions[:2] == ["document.created", "document.version_created"]
    assert "document.updated" in actions
    assert actions[-1] == "document.exported"

    consent_id = patients_service.get_patient_detail(
        db, auth_user(ana), organization_id, patient_id
    ).active_consent.id
    patients_service.revoke_consent(
        db,
        auth_user(ana),
        organization_id,
        patient_id,
        consent_id,
    )

    with pytest.raises(ApiError) as blocked:
        documents_service.export_document(
            db,
            auth_user(ana),
            organization_id,
            document_id,
            fmt="docx",
        )
    assert blocked.value.status_code == 409
    assert blocked.value.code == "consent_required"


def test_document_state_guards(db: Session) -> None:
    ana = make_user("ana")
    organization_id = bootstrap(db, ana)
    patient_id = create_patient(db, ana, organization_id)
    case_id = create_case(db, ana, organization_id, patient_id)

    with pytest.raises(ApiError) as missing_consent:
        documents_service.create_document(
            db,
            auth_user(ana),
            organization_id,
            DocumentCreate(
                case_id=case_id,
                template_id=demo_template_id(db),
                content=content_input(),
            ),
        )
    assert missing_consent.value.code == "consent_required"

    grant_consent(db, ana, organization_id, patient_id)
    document_id = create_document(db, ana, organization_id, case_id)

    with pytest.raises(ApiError) as missing_template:
        documents_service.create_document(
            db,
            auth_user(ana),
            organization_id,
            DocumentCreate(
                case_id=case_id,
                template_id=uuid.uuid4(),
                content=content_input(),
            ),
        )
    assert missing_template.value.status_code == 404

    cases_service.close_case(db, auth_user(ana), organization_id, case_id)
    with pytest.raises(ApiError) as closed_case:
        documents_service.create_document(
            db,
            auth_user(ana),
            organization_id,
            DocumentCreate(
                case_id=case_id,
                template_id=demo_template_id(db),
                content=content_input(),
            ),
        )
    assert closed_case.value.code == "case_closed"

    with pytest.raises(ApiError) as export_closed:
        documents_service.export_document(
            db,
            auth_user(ana),
            organization_id,
            document_id,
            fmt="docx",
        )
    assert export_closed.value.code == "case_closed"


def test_document_cross_tenant_access_is_hidden(db: Session) -> None:
    ana = make_user("ana")
    bia = make_user("bia")
    ana_org = bootstrap(db, ana, name="Clínica Ana")
    bia_org = bootstrap(db, bia, name="Clínica Bia")
    as_user(db, ana)
    _, case_id, document_id = setup_document(db, ana, ana_org)

    as_user(db, bia)
    assert documents_service.list_documents(db, auth_user(bia), bia_org) == []
    assert cases_service.list_cases(db, auth_user(bia), bia_org) == []

    for call in (
        lambda: documents_service.get_document(db, auth_user(bia), bia_org, document_id),
        lambda: cases_service.get_case_detail(db, auth_user(bia), bia_org, case_id),
        lambda: documents_service.export_document(
            db, auth_user(bia), bia_org, document_id, fmt="docx"
        ),
    ):
        with pytest.raises(ApiError) as hidden:
            call()
        assert hidden.value.status_code == 404
