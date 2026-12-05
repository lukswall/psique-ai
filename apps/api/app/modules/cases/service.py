from datetime import UTC, datetime
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.errors import ApiError
from app.modules.audit.service import record_event
from app.modules.cases.models import Case
from app.modules.cases.schemas import CaseCreate, CaseResponse, CaseUpdate
from app.modules.documents.models import Document
from app.modules.identity.auth import AuthUser
from app.modules.identity.service import ensure_user
from app.modules.patients.models import Patient
from app.modules.patients.service import get_patient
from app.modules.tenancy.service import require_member


def get_case(db: Session, organization_id: UUID, case_id: UUID) -> Case:
    case = db.get(Case, case_id)
    if case is None or case.organization_id != organization_id:
        raise ApiError(404, "not_found", "Caso não encontrado.")
    return case


def _document_counts(db: Session, case_ids: list[UUID]) -> dict[UUID, int]:
    if not case_ids:
        return {}
    rows = db.execute(
        select(Document.case_id, func.count(Document.id))
        .where(Document.case_id.in_(case_ids))
        .group_by(Document.case_id)
    ).all()
    return {case_id: count for case_id, count in rows}


def _to_response(case: Case, patient_name: str, document_count: int) -> CaseResponse:
    return CaseResponse(
        id=case.id,
        patient_id=case.patient_id,
        patient_name=patient_name,
        title=case.title,
        status=case.status,
        opened_at=case.opened_at,
        closed_at=case.closed_at,
        created_at=case.created_at,
        document_count=document_count,
    )


def create_case(
    db: Session,
    auth_user: AuthUser,
    organization_id: UUID,
    payload: CaseCreate,
    *,
    ip_address: str | None = None,
    user_agent: str | None = None,
) -> CaseResponse:
    require_member(db, organization_id, auth_user.id)
    patient = get_patient(db, organization_id, payload.patient_id)
    if patient.status != "active":
        raise ApiError(409, "conflict", "Paciente arquivado não pode receber novos casos.")
    ensure_user(db, auth_user)

    case = Case(
        organization_id=organization_id,
        patient_id=patient.id,
        title=payload.title,
        status="open",
        created_by=auth_user.id,
    )
    db.add(case)
    db.flush()

    record_event(
        db,
        actor_id=auth_user.id,
        action="case.created",
        resource_type="case",
        organization_id=organization_id,
        resource_id=str(case.id),
        metadata={"patient_id": str(patient.id)},
        ip_address=ip_address,
        user_agent=user_agent,
    )
    db.flush()
    return _to_response(case, patient.full_name, 0)


def list_cases(
    db: Session,
    auth_user: AuthUser,
    organization_id: UUID,
    *,
    patient_id: UUID | None = None,
    limit: int = 100,
) -> list[CaseResponse]:
    require_member(db, organization_id, auth_user.id)

    statement = (
        select(Case, Patient.full_name)
        .join(Patient, Patient.id == Case.patient_id)
        .where(Case.organization_id == organization_id)
    )
    if patient_id is not None:
        statement = statement.where(Case.patient_id == patient_id)
    rows = db.execute(
        statement.order_by(Case.opened_at.desc(), Case.created_at.desc()).limit(limit)
    ).all()
    cases = [case for case, _ in rows]
    counts = _document_counts(db, [case.id for case in cases])
    return [_to_response(case, patient_name, counts.get(case.id, 0)) for case, patient_name in rows]


def get_case_detail(
    db: Session,
    auth_user: AuthUser,
    organization_id: UUID,
    case_id: UUID,
) -> CaseResponse:
    require_member(db, organization_id, auth_user.id)
    case = get_case(db, organization_id, case_id)
    patient = get_patient(db, organization_id, case.patient_id)
    counts = _document_counts(db, [case.id])
    return _to_response(case, patient.full_name, counts.get(case.id, 0))


def update_case(
    db: Session,
    auth_user: AuthUser,
    organization_id: UUID,
    case_id: UUID,
    payload: CaseUpdate,
    *,
    ip_address: str | None = None,
    user_agent: str | None = None,
) -> CaseResponse:
    require_member(db, organization_id, auth_user.id)
    case = get_case(db, organization_id, case_id)
    case.title = payload.title
    record_event(
        db,
        actor_id=auth_user.id,
        action="case.updated",
        resource_type="case",
        organization_id=organization_id,
        resource_id=str(case.id),
        metadata={},
        ip_address=ip_address,
        user_agent=user_agent,
    )
    db.flush()
    patient = get_patient(db, organization_id, case.patient_id)
    counts = _document_counts(db, [case.id])
    return _to_response(case, patient.full_name, counts.get(case.id, 0))


def close_case(
    db: Session,
    auth_user: AuthUser,
    organization_id: UUID,
    case_id: UUID,
    *,
    ip_address: str | None = None,
    user_agent: str | None = None,
) -> CaseResponse:
    require_member(db, organization_id, auth_user.id)
    case = get_case(db, organization_id, case_id)
    if case.status == "closed":
        raise ApiError(409, "conflict", "O caso já está fechado.")

    case.status = "closed"
    case.closed_at = datetime.now(UTC)
    record_event(
        db,
        actor_id=auth_user.id,
        action="case.closed",
        resource_type="case",
        organization_id=organization_id,
        resource_id=str(case.id),
        metadata={},
        ip_address=ip_address,
        user_agent=user_agent,
    )
    db.flush()
    patient = get_patient(db, organization_id, case.patient_id)
    counts = _document_counts(db, [case.id])
    return _to_response(case, patient.full_name, counts.get(case.id, 0))


def reopen_case(
    db: Session,
    auth_user: AuthUser,
    organization_id: UUID,
    case_id: UUID,
    *,
    ip_address: str | None = None,
    user_agent: str | None = None,
) -> CaseResponse:
    require_member(db, organization_id, auth_user.id)
    case = get_case(db, organization_id, case_id)
    if case.status == "open":
        raise ApiError(409, "conflict", "O caso já está aberto.")

    case.status = "open"
    case.closed_at = None
    record_event(
        db,
        actor_id=auth_user.id,
        action="case.reopened",
        resource_type="case",
        organization_id=organization_id,
        resource_id=str(case.id),
        metadata={},
        ip_address=ip_address,
        user_agent=user_agent,
    )
    db.flush()
    patient = get_patient(db, organization_id, case.patient_id)
    counts = _document_counts(db, [case.id])
    return _to_response(case, patient.full_name, counts.get(case.id, 0))
