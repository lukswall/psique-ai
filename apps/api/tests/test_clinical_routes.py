import uuid
from datetime import UTC, date, datetime

import pytest
from app.core.config import Settings, get_settings
from app.db.session import get_authenticated_db
from app.main import app
from app.modules.cases.schemas import CaseResponse
from app.modules.documents.schemas import (
    DocumentContent,
    DocumentDetailResponse,
    DocumentResponse,
    DocumentSections,
    DocumentTemplateResponse,
    DocumentVersionResponse,
    PatientSnapshot,
    ProfessionalSnapshot,
)
from app.modules.identity.auth import AuthUser, get_current_user
from app.modules.identity.supabase_admin import get_supabase_admin
from app.modules.patients.schemas import ConsentResponse, PatientResponse
from fastapi.testclient import TestClient

ORG_ID = uuid.uuid4()
USER_ID = uuid.uuid4()
PATIENT_ID = uuid.uuid4()
CONSENT_ID = uuid.uuid4()
CASE_ID = uuid.uuid4()
DOCUMENT_ID = uuid.uuid4()
TEMPLATE_ID = uuid.uuid4()


@pytest.fixture
def authenticated() -> None:
    app.dependency_overrides[get_current_user] = lambda: AuthUser(
        id=USER_ID,
        email="ana@example.com",
        full_name="Ana Souza",
        claims={"sub": str(USER_ID), "email": "ana@example.com"},
    )
    app.dependency_overrides[get_authenticated_db] = lambda: None
    app.dependency_overrides[get_supabase_admin] = lambda: object()
    app.dependency_overrides[get_settings] = lambda: Settings(
        _env_file=None,
        environment="test",
        supabase_url="https://test.supabase.co",
    )
    yield
    app.dependency_overrides.clear()


def patient() -> PatientResponse:
    return PatientResponse(
        id=PATIENT_ID,
        full_name="Paciente Sintético Alfa",
        birth_date=date(1990, 1, 1),
        email="paciente@example.com",
        phone=None,
        status="active",
        created_at=datetime.now(UTC),
        active_consent=None,
    )


def consent() -> ConsentResponse:
    return ConsentResponse(
        id=CONSENT_ID,
        type="document_generation",
        version="2026-12-05",
        granted_at=datetime.now(UTC),
        revoked_at=None,
    )


def case() -> CaseResponse:
    now = datetime.now(UTC)
    return CaseResponse(
        id=CASE_ID,
        patient_id=PATIENT_ID,
        patient_name="Paciente Sintético Alfa",
        title="Avaliação neuropsicológica",
        status="open",
        opened_at=now,
        closed_at=None,
        created_at=now,
        document_count=1,
    )


def template() -> DocumentTemplateResponse:
    return DocumentTemplateResponse(
        id=TEMPLATE_ID,
        code="laudo_neuropsicologico_adulto_v1",
        name="Laudo neuropsicológico adulto (demonstrativo)",
        document_type="laudo",
        version=1,
        is_system=True,
    )


def document() -> DocumentResponse:
    now = datetime.now(UTC)
    return DocumentResponse(
        id=DOCUMENT_ID,
        case_id=CASE_ID,
        case_title="Avaliação neuropsicológica",
        patient_name="Paciente Sintético Alfa",
        template_code="laudo_neuropsicologico_adulto_v1",
        reference_code=f"LAU-{str(DOCUMENT_ID)[:8].upper()}",
        title="Laudo — Paciente Sintético Alfa",
        document_type="laudo",
        status="draft",
        current_version_no=1,
        created_at=now,
        updated_at=now,
    )


def document_detail() -> DocumentDetailResponse:
    sections = DocumentSections(
        motivo="Motivo sintético.",
        procedimentos="Procedimentos sintéticos.",
        resultados="Resultados sintéticos.",
        interpretacao="Interpretação sintética.",
        conclusao="Conclusão sintética.",
        referencias="",
    )
    return DocumentDetailResponse(
        **document().model_dump(),
        current_version=DocumentVersionResponse(
            version_no=1,
            content=DocumentContent(
                patient=PatientSnapshot(
                    full_name="Paciente Sintético Alfa",
                    birth_date=date(1990, 1, 1),
                ),
                professional=ProfessionalSnapshot(
                    full_name="Ana Souza",
                    crp="12345/SP",
                ),
                sections=sections,
                place="São Paulo",
                date=date(2026, 12, 5),
            ),
            content_hash="a" * 64,
            created_at=datetime.now(UTC),
        ),
    )


def test_patient_routes(
    client: TestClient, authenticated: None, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(
        "app.api.v1.routes.patients.service.list_patients",
        lambda *args, **kwargs: [patient()],
    )
    monkeypatch.setattr(
        "app.api.v1.routes.patients.service.create_patient",
        lambda *args, **kwargs: patient(),
    )
    monkeypatch.setattr(
        "app.api.v1.routes.patients.service.get_patient_detail",
        lambda *args, **kwargs: patient(),
    )
    monkeypatch.setattr(
        "app.api.v1.routes.patients.service.update_patient",
        lambda *args, **kwargs: patient(),
    )
    monkeypatch.setattr(
        "app.api.v1.routes.patients.service.grant_consent",
        lambda *args, **kwargs: consent(),
    )
    monkeypatch.setattr(
        "app.api.v1.routes.patients.service.revoke_consent",
        lambda *args, **kwargs: consent(),
    )

    base = f"/api/v1/organizations/{ORG_ID}/patients"
    responses = [
        client.get(f"{base}?query=alfa&limit=10"),
        client.post(
            base,
            json={"full_name": "Paciente Sintético Alfa", "birth_date": "1990-01-01"},
        ),
        client.get(f"{base}/{PATIENT_ID}"),
        client.patch(f"{base}/{PATIENT_ID}", json={"phone": "11999990000"}),
        client.post(f"{base}/{PATIENT_ID}/consents", json={"version": "2026-12-05"}),
        client.post(f"{base}/{PATIENT_ID}/consents/{CONSENT_ID}/revoke"),
    ]

    assert responses[0].status_code == 200
    assert responses[0].json()[0]["full_name"] == "Paciente Sintético Alfa"
    assert responses[1].status_code == 201
    assert responses[2].status_code == 200
    assert responses[3].status_code == 200
    assert responses[4].status_code == 201
    assert responses[4].json()["type"] == "document_generation"
    assert responses[5].status_code == 200


def test_case_routes(
    client: TestClient, authenticated: None, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(
        "app.api.v1.routes.cases.service.list_cases",
        lambda *args, **kwargs: [case()],
    )
    monkeypatch.setattr(
        "app.api.v1.routes.cases.service.create_case",
        lambda *args, **kwargs: case(),
    )
    monkeypatch.setattr(
        "app.api.v1.routes.cases.service.get_case_detail",
        lambda *args, **kwargs: case(),
    )
    monkeypatch.setattr(
        "app.api.v1.routes.cases.service.update_case",
        lambda *args, **kwargs: case(),
    )
    monkeypatch.setattr(
        "app.api.v1.routes.cases.service.close_case",
        lambda *args, **kwargs: case(),
    )
    monkeypatch.setattr(
        "app.api.v1.routes.cases.service.reopen_case",
        lambda *args, **kwargs: case(),
    )

    base = f"/api/v1/organizations/{ORG_ID}/cases"
    responses = [
        client.get(f"{base}?patient_id={PATIENT_ID}&limit=10"),
        client.post(
            base,
            json={"patient_id": str(PATIENT_ID), "title": "Avaliação neuropsicológica"},
        ),
        client.get(f"{base}/{CASE_ID}"),
        client.patch(f"{base}/{CASE_ID}", json={"title": "Avaliação revista"}),
        client.post(f"{base}/{CASE_ID}/close"),
        client.post(f"{base}/{CASE_ID}/reopen"),
    ]

    assert all(response.status_code in (200, 201) for response in responses)
    assert responses[1].json()["patient_name"] == "Paciente Sintético Alfa"


def test_document_routes(
    client: TestClient, authenticated: None, monkeypatch: pytest.MonkeyPatch
) -> None:
    content = {
        "sections": {
            "motivo": "Motivo sintético.",
            "procedimentos": "Procedimentos sintéticos.",
            "resultados": "Resultados sintéticos.",
            "interpretacao": "Interpretação sintética.",
            "conclusao": "Conclusão sintética.",
            "referencias": "",
        },
        "place": "São Paulo",
        "date": "2026-12-05",
    }
    monkeypatch.setattr(
        "app.api.v1.routes.documents.service.list_templates",
        lambda *args, **kwargs: [template()],
    )
    monkeypatch.setattr(
        "app.api.v1.routes.documents.service.list_documents",
        lambda *args, **kwargs: [document()],
    )
    monkeypatch.setattr(
        "app.api.v1.routes.documents.service.create_document",
        lambda *args, **kwargs: document_detail(),
    )
    monkeypatch.setattr(
        "app.api.v1.routes.documents.service.get_document",
        lambda *args, **kwargs: document_detail(),
    )
    monkeypatch.setattr(
        "app.api.v1.routes.documents.service.update_document",
        lambda *args, **kwargs: document_detail(),
    )
    monkeypatch.setattr(
        "app.api.v1.routes.documents.service.export_document",
        lambda *args, **kwargs: (
            b"%PDF-1.7",
            f"laudo-{str(DOCUMENT_ID)[:8]}.pdf",
            "application/pdf",
        ),
    )

    base = f"/api/v1/organizations/{ORG_ID}"
    list_templates = client.get(f"{base}/document-templates")
    list_documents = client.get(f"{base}/documents?case_id={CASE_ID}")
    create = client.post(
        f"{base}/documents",
        json={
            "case_id": str(CASE_ID),
            "template_id": str(TEMPLATE_ID),
            "content": content,
        },
    )
    read = client.get(f"{base}/documents/{DOCUMENT_ID}")
    update = client.patch(
        f"{base}/documents/{DOCUMENT_ID}",
        json={"title": "Laudo revisado", "content": content},
    )
    exported = client.post(f"{base}/documents/{DOCUMENT_ID}/export?format=pdf")

    assert list_templates.status_code == 200
    assert list_templates.json()[0]["is_system"] is True
    assert list_documents.status_code == 200
    assert create.status_code == 201
    assert create.json()["current_version"]["content"]["professional"]["crp"] == "12345/SP"
    assert read.status_code == 200
    assert update.status_code == 200
    assert exported.status_code == 200
    assert exported.content == b"%PDF-1.7"
    assert exported.headers["content-type"] == "application/pdf"
    assert exported.headers["cache-control"] == "no-store"
    assert "attachment" in exported.headers["content-disposition"]
