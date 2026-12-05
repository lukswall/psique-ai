import hashlib
import json
from typing import Any
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.errors import ApiError
from app.modules.audit.service import record_event
from app.modules.cases.models import Case
from app.modules.cases.service import get_case
from app.modules.documents.models import Document, DocumentTemplate, DocumentVersion
from app.modules.documents.renderer import (
    MEDIA_TYPES,
    PdfUnavailableError,
    document_type_label,
    export_filename,
    reference_code,
    render_docx,
    render_pdf,
)
from app.modules.documents.schemas import (
    DocumentContent,
    DocumentContentInput,
    DocumentCreate,
    DocumentDetailResponse,
    DocumentResponse,
    DocumentTemplateResponse,
    DocumentUpdate,
    DocumentVersionResponse,
)
from app.modules.identity.auth import AuthUser
from app.modules.identity.models import User
from app.modules.identity.service import ensure_user
from app.modules.patients.models import Patient
from app.modules.patients.service import get_patient, require_active_consent
from app.modules.tenancy.service import require_member


def _require_crp(user: User) -> None:
    if not user.crp_number or not user.crp_uf:
        raise ApiError(
            403,
            "crp_required",
            "Cadastre seu CRP antes de criar ou exportar documentos.",
        )


def _require_professional_name(user: User) -> None:
    if not user.full_name or not user.full_name.strip():
        raise ApiError(
            403,
            "profile_incomplete",
            "Complete seu nome profissional antes de criar documentos.",
        )


def get_template(
    db: Session,
    organization_id: UUID,
    template_id: UUID,
) -> DocumentTemplate:
    template = db.get(DocumentTemplate, template_id)
    if template is None or template.organization_id not in (None, organization_id):
        raise ApiError(404, "not_found", "Template não encontrado.")
    if template.status != "active":
        raise ApiError(409, "conflict", "Template indisponível.")
    return template


def list_templates(
    db: Session,
    auth_user: AuthUser,
    organization_id: UUID,
) -> list[DocumentTemplateResponse]:
    require_member(db, organization_id, auth_user.id)
    templates = (
        db.execute(
            select(DocumentTemplate)
            .where(
                DocumentTemplate.status == "active",
                (DocumentTemplate.organization_id.is_(None))
                | (DocumentTemplate.organization_id == organization_id),
            )
            .order_by(DocumentTemplate.name, DocumentTemplate.version.desc())
        )
        .scalars()
        .all()
    )
    return [
        DocumentTemplateResponse(
            id=template.id,
            code=template.code,
            name=template.name,
            document_type=template.document_type,
            version=template.version,
            is_system=template.is_system,
        )
        for template in templates
    ]


def _canonical_content(content: dict[str, Any]) -> str:
    return json.dumps(content, sort_keys=True, separators=(",", ":"), ensure_ascii=False)


def content_hash(content: dict[str, Any]) -> str:
    return hashlib.sha256(_canonical_content(content).encode("utf-8")).hexdigest()


def _build_content(
    patient: Patient,
    user: User,
    payload: DocumentContentInput,
) -> dict[str, Any]:
    return {
        "patient": {
            "full_name": patient.full_name,
            "birth_date": patient.birth_date.isoformat(),
        },
        "professional": {
            "full_name": (user.full_name or "").strip(),
            "crp": f"{user.crp_number}/{user.crp_uf}",
        },
        "sections": payload.sections.model_dump(),
        "place": payload.place,
        "date": payload.date.isoformat(),
    }


def _default_title(document_type: str, patient_name: str) -> str:
    return f"{document_type_label(document_type)} — {patient_name}"


def _get_current_version(db: Session, document: Document) -> DocumentVersion:
    version = db.execute(
        select(DocumentVersion).where(
            DocumentVersion.document_id == document.id,
            DocumentVersion.version_no == document.current_version_no,
        )
    ).scalar_one_or_none()
    if version is None:
        raise ApiError(500, "document_version_missing", "Versão atual do documento não encontrada.")
    return version


def _to_response(
    document: Document,
    case: Case,
    patient: Patient,
    template: DocumentTemplate | None,
) -> DocumentResponse:
    return DocumentResponse(
        id=document.id,
        case_id=document.case_id,
        case_title=case.title,
        patient_name=patient.full_name,
        template_code=template.code if template else "unknown",
        reference_code=reference_code(document.document_type, document.id),
        title=document.title,
        document_type=document.document_type,
        status=document.status,
        current_version_no=document.current_version_no,
        created_at=document.created_at,
        updated_at=document.updated_at,
    )


def _to_detail(
    document: Document,
    case: Case,
    patient: Patient,
    template: DocumentTemplate | None,
    version: DocumentVersion,
) -> DocumentDetailResponse:
    base = _to_response(document, case, patient, template)
    return DocumentDetailResponse(
        **base.model_dump(),
        current_version=DocumentVersionResponse(
            version_no=version.version_no,
            content=DocumentContent.model_validate(version.content),
            content_hash=version.content_hash,
            created_at=version.created_at,
        ),
    )


def _load_document(
    db: Session,
    organization_id: UUID,
    document_id: UUID,
) -> tuple[Document, Case, Patient, DocumentTemplate | None]:
    document = db.get(Document, document_id)
    if document is None or document.organization_id != organization_id:
        raise ApiError(404, "not_found", "Documento não encontrado.")
    case = db.get(Case, document.case_id)
    if case is None or case.organization_id != organization_id:
        raise ApiError(404, "not_found", "Caso não encontrado.")
    patient = db.get(Patient, case.patient_id)
    if patient is None or patient.organization_id != organization_id:
        raise ApiError(404, "not_found", "Paciente não encontrado.")
    template = db.get(DocumentTemplate, document.template_id)
    return document, case, patient, template


def create_document(
    db: Session,
    auth_user: AuthUser,
    organization_id: UUID,
    payload: DocumentCreate,
    *,
    ip_address: str | None = None,
    user_agent: str | None = None,
) -> DocumentDetailResponse:
    require_member(db, organization_id, auth_user.id)
    ensure_user(db, auth_user)
    user = db.get(User, auth_user.id)
    if user is None:
        raise ApiError(500, "user_missing", "Perfil profissional não encontrado.")
    _require_professional_name(user)
    _require_crp(user)

    case = get_case(db, organization_id, payload.case_id)
    if case.status != "open":
        raise ApiError(409, "case_closed", "O caso precisa estar aberto para gerar o documento.")
    patient = get_patient(db, organization_id, case.patient_id)
    if patient.status != "active":
        raise ApiError(409, "conflict", "Paciente arquivado não pode gerar documentos.")
    require_active_consent(db, patient.id)
    template = get_template(db, organization_id, payload.template_id)

    content = _build_content(patient, user, payload.content)
    document = Document(
        organization_id=organization_id,
        case_id=case.id,
        template_id=template.id,
        template_version=template.version,
        document_type=template.document_type,
        title=payload.title or _default_title(template.document_type, patient.full_name),
        status="draft",
        current_version_no=1,
        created_by=auth_user.id,
    )
    db.add(document)
    db.flush()

    version = DocumentVersion(
        document_id=document.id,
        version_no=1,
        content=content,
        content_hash=content_hash(content),
        created_by=auth_user.id,
    )
    db.add(version)
    db.flush()

    record_event(
        db,
        actor_id=auth_user.id,
        action="document.created",
        resource_type="document",
        organization_id=organization_id,
        resource_id=str(document.id),
        metadata={"document_type": document.document_type, "template_code": template.code},
        ip_address=ip_address,
        user_agent=user_agent,
    )
    db.flush()
    return _to_detail(document, case, patient, template, version)


def list_documents(
    db: Session,
    auth_user: AuthUser,
    organization_id: UUID,
    *,
    case_id: UUID | None = None,
    limit: int = 100,
) -> list[DocumentResponse]:
    require_member(db, organization_id, auth_user.id)

    statement = (
        select(Document, Case, Patient, DocumentTemplate)
        .join(Case, Case.id == Document.case_id)
        .join(Patient, Patient.id == Case.patient_id)
        .outerjoin(DocumentTemplate, DocumentTemplate.id == Document.template_id)
        .where(Document.organization_id == organization_id)
    )
    if case_id is not None:
        statement = statement.where(Document.case_id == case_id)
    rows = db.execute(statement.order_by(Document.created_at.desc()).limit(limit)).all()
    return [
        _to_response(document, case, patient, template)
        for document, case, patient, template in rows
    ]


def get_document(
    db: Session,
    auth_user: AuthUser,
    organization_id: UUID,
    document_id: UUID,
) -> DocumentDetailResponse:
    require_member(db, organization_id, auth_user.id)
    document, case, patient, template = _load_document(db, organization_id, document_id)
    version = _get_current_version(db, document)
    return _to_detail(document, case, patient, template, version)


def update_document(
    db: Session,
    auth_user: AuthUser,
    organization_id: UUID,
    document_id: UUID,
    payload: DocumentUpdate,
    *,
    ip_address: str | None = None,
    user_agent: str | None = None,
) -> DocumentDetailResponse:
    require_member(db, organization_id, auth_user.id)
    ensure_user(db, auth_user)
    user = db.get(User, auth_user.id)
    if user is None:
        raise ApiError(500, "user_missing", "Perfil profissional não encontrado.")
    _require_crp(user)

    document, case, patient, template = _load_document(db, organization_id, document_id)
    if document.status != "draft":
        raise ApiError(409, "conflict", "Somente rascunhos podem ser editados.")
    if case.status != "open":
        raise ApiError(409, "case_closed", "O caso precisa estar aberto para editar o documento.")
    if patient.status != "active":
        raise ApiError(409, "conflict", "Paciente arquivado não pode gerar documentos.")
    require_active_consent(db, patient.id)

    current = _get_current_version(db, document)
    stored = current.content
    new_content = {
        "patient": stored["patient"],
        "professional": stored["professional"],
        "sections": payload.content.sections.model_dump(),
        "place": payload.content.place,
        "date": payload.content.date.isoformat(),
    }
    new_hash = content_hash(new_content)

    title_changed = payload.title is not None and payload.title != document.title
    if payload.title is not None:
        document.title = payload.title

    if new_hash == current.content_hash:
        if title_changed:
            record_event(
                db,
                actor_id=auth_user.id,
                action="document.updated",
                resource_type="document",
                organization_id=organization_id,
                resource_id=str(document.id),
                metadata={"field": "title"},
                ip_address=ip_address,
                user_agent=user_agent,
            )
            db.flush()
        return _to_detail(document, case, patient, template, current)

    version_no = current.version_no + 1
    version = DocumentVersion(
        document_id=document.id,
        version_no=version_no,
        content=new_content,
        content_hash=new_hash,
        created_by=auth_user.id,
    )
    db.add(version)
    document.current_version_no = version_no
    db.flush()

    record_event(
        db,
        actor_id=auth_user.id,
        action="document.version_created",
        resource_type="document",
        organization_id=organization_id,
        resource_id=str(document.id),
        metadata={"version_no": version_no},
        ip_address=ip_address,
        user_agent=user_agent,
    )
    db.flush()
    return _to_detail(document, case, patient, template, version)


def export_document(
    db: Session,
    auth_user: AuthUser,
    organization_id: UUID,
    document_id: UUID,
    *,
    fmt: str,
    ip_address: str | None = None,
    user_agent: str | None = None,
) -> tuple[bytes, str, str]:
    require_member(db, organization_id, auth_user.id)
    if fmt not in MEDIA_TYPES:
        raise ApiError(400, "invalid_request", "Formato de exportação inválido.")
    user = db.get(User, auth_user.id)
    if user is None:
        raise ApiError(500, "user_missing", "Perfil profissional não encontrado.")
    _require_crp(user)

    document, case, patient, template = _load_document(db, organization_id, document_id)
    if document.status != "draft":
        raise ApiError(409, "conflict", "Somente rascunhos podem ser exportados nesta etapa.")
    if case.status != "open":
        raise ApiError(409, "case_closed", "O caso precisa estar aberto para exportar o documento.")
    if patient.status != "active":
        raise ApiError(409, "conflict", "Paciente arquivado não pode gerar documentos.")
    require_active_consent(db, patient.id)
    if template is None or template.status != "active":
        raise ApiError(409, "conflict", "Template indisponível.")

    version = _get_current_version(db, document)
    try:
        payload = render_pdf(version.content) if fmt == "pdf" else render_docx(version.content)
    except PdfUnavailableError as exc:
        raise ApiError(
            503,
            "pdf_unavailable",
            "Geração de PDF indisponível neste ambiente. Baixe o DOCX ou tente no staging.",
        ) from exc

    record_event(
        db,
        actor_id=auth_user.id,
        action="document.exported",
        resource_type="document",
        organization_id=organization_id,
        resource_id=str(document.id),
        metadata={"format": fmt, "version_no": version.version_no},
        ip_address=ip_address,
        user_agent=user_agent,
    )
    db.flush()
    return (
        payload,
        export_filename(document.document_type, document.id, fmt),
        MEDIA_TYPES[fmt],
    )
