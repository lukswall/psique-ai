from datetime import UTC, datetime
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.errors import ApiError
from app.modules.audit.service import record_event
from app.modules.identity.auth import AuthUser
from app.modules.identity.service import ensure_user
from app.modules.patients.models import Consent, Patient
from app.modules.patients.schemas import (
    ConsentCreate,
    ConsentResponse,
    PatientCreate,
    PatientResponse,
    PatientUpdate,
)
from app.modules.tenancy.service import require_member

CONSENT_TYPE = "document_generation"


def get_patient(db: Session, organization_id: UUID, patient_id: UUID) -> Patient:
    patient = db.get(Patient, patient_id)
    if patient is None or patient.organization_id != organization_id:
        raise ApiError(404, "not_found", "Paciente não encontrado.")
    return patient


def get_active_consent(db: Session, patient_id: UUID) -> Consent | None:
    return db.execute(
        select(Consent).where(
            Consent.patient_id == patient_id,
            Consent.type == CONSENT_TYPE,
            Consent.revoked_at.is_(None),
        )
    ).scalar_one_or_none()


def require_active_consent(db: Session, patient_id: UUID) -> Consent:
    consent = get_active_consent(db, patient_id)
    if consent is None:
        raise ApiError(
            409,
            "consent_required",
            "O paciente não possui consentimento ativo para geração de documento.",
        )
    return consent


def _to_response(patient: Patient, consent: Consent | None) -> PatientResponse:
    return PatientResponse(
        id=patient.id,
        full_name=patient.full_name,
        birth_date=patient.birth_date,
        email=patient.email,
        phone=patient.phone,
        status=patient.status,
        created_at=patient.created_at,
        active_consent=ConsentResponse.model_validate(consent) if consent else None,
    )


def create_patient(
    db: Session,
    auth_user: AuthUser,
    organization_id: UUID,
    payload: PatientCreate,
    *,
    ip_address: str | None = None,
    user_agent: str | None = None,
) -> PatientResponse:
    require_member(db, organization_id, auth_user.id)
    ensure_user(db, auth_user)

    patient = Patient(
        organization_id=organization_id,
        full_name=payload.full_name,
        birth_date=payload.birth_date,
        email=str(payload.email) if payload.email else None,
        phone=payload.phone,
        status="active",
        created_by=auth_user.id,
    )
    db.add(patient)
    db.flush()

    record_event(
        db,
        actor_id=auth_user.id,
        action="patient.created",
        resource_type="patient",
        organization_id=organization_id,
        resource_id=str(patient.id),
        metadata={"status": patient.status},
        ip_address=ip_address,
        user_agent=user_agent,
    )
    db.flush()
    return _to_response(patient, None)


def list_patients(
    db: Session,
    auth_user: AuthUser,
    organization_id: UUID,
    *,
    query: str | None = None,
    limit: int = 50,
) -> list[PatientResponse]:
    require_member(db, organization_id, auth_user.id)

    statement = select(Patient).where(
        Patient.organization_id == organization_id,
        Patient.status == "active",
    )
    if query:
        statement = statement.where(Patient.full_name.ilike(f"%{query.strip()}%"))
    patients = (
        db.execute(statement.order_by(Patient.full_name, Patient.created_at).limit(limit))
        .scalars()
        .all()
    )
    if not patients:
        return []

    consents = (
        db.execute(
            select(Consent).where(
                Consent.patient_id.in_([patient.id for patient in patients]),
                Consent.type == CONSENT_TYPE,
                Consent.revoked_at.is_(None),
            )
        )
        .scalars()
        .all()
    )
    consent_by_patient = {consent.patient_id: consent for consent in consents}
    return [_to_response(patient, consent_by_patient.get(patient.id)) for patient in patients]


def get_patient_detail(
    db: Session,
    auth_user: AuthUser,
    organization_id: UUID,
    patient_id: UUID,
) -> PatientResponse:
    require_member(db, organization_id, auth_user.id)
    patient = get_patient(db, organization_id, patient_id)
    return _to_response(patient, get_active_consent(db, patient_id))


def update_patient(
    db: Session,
    auth_user: AuthUser,
    organization_id: UUID,
    patient_id: UUID,
    payload: PatientUpdate,
    *,
    ip_address: str | None = None,
    user_agent: str | None = None,
) -> PatientResponse:
    require_member(db, organization_id, auth_user.id)
    patient = get_patient(db, organization_id, patient_id)
    if patient.status != "active":
        raise ApiError(409, "conflict", "Paciente arquivado não pode ser alterado.")

    changes = payload.model_dump(exclude_unset=True)
    fields: list[str] = []
    if changes.get("full_name") is not None:
        patient.full_name = changes["full_name"]
        fields.append("full_name")
    if changes.get("birth_date") is not None:
        patient.birth_date = changes["birth_date"]
        fields.append("birth_date")
    if "email" in changes:
        patient.email = str(changes["email"]) if changes["email"] else None
        fields.append("email")
    if "phone" in changes:
        patient.phone = changes["phone"]
        fields.append("phone")

    if fields:
        record_event(
            db,
            actor_id=auth_user.id,
            action="patient.updated",
            resource_type="patient",
            organization_id=organization_id,
            resource_id=str(patient.id),
            metadata={"fields": sorted(fields)},
            ip_address=ip_address,
            user_agent=user_agent,
        )
        db.flush()

    return _to_response(patient, get_active_consent(db, patient_id))


def grant_consent(
    db: Session,
    auth_user: AuthUser,
    organization_id: UUID,
    patient_id: UUID,
    payload: ConsentCreate,
    *,
    ip_address: str | None = None,
    user_agent: str | None = None,
) -> ConsentResponse:
    require_member(db, organization_id, auth_user.id)
    patient = get_patient(db, organization_id, patient_id)
    if patient.status != "active":
        raise ApiError(409, "conflict", "Paciente arquivado não pode receber consentimento.")
    if get_active_consent(db, patient_id) is not None:
        raise ApiError(409, "conflict", "Já existe um consentimento ativo para este paciente.")

    consent = Consent(
        organization_id=organization_id,
        patient_id=patient_id,
        type=CONSENT_TYPE,
        version=payload.version,
        granted_by=auth_user.id,
    )
    db.add(consent)
    try:
        db.flush()
    except IntegrityError as exc:
        raise ApiError(
            409, "conflict", "Já existe um consentimento ativo para este paciente."
        ) from exc

    record_event(
        db,
        actor_id=auth_user.id,
        action="consent.granted",
        resource_type="consent",
        organization_id=organization_id,
        resource_id=str(consent.id),
        metadata={"type": CONSENT_TYPE, "version": payload.version},
        ip_address=ip_address,
        user_agent=user_agent,
    )
    db.flush()
    return ConsentResponse.model_validate(consent)


def revoke_consent(
    db: Session,
    auth_user: AuthUser,
    organization_id: UUID,
    patient_id: UUID,
    consent_id: UUID,
    *,
    ip_address: str | None = None,
    user_agent: str | None = None,
) -> ConsentResponse:
    require_member(db, organization_id, auth_user.id)
    get_patient(db, organization_id, patient_id)

    consent = db.get(Consent, consent_id)
    if (
        consent is None
        or consent.patient_id != patient_id
        or consent.organization_id != organization_id
    ):
        raise ApiError(404, "not_found", "Consentimento não encontrado.")
    if consent.revoked_at is not None:
        raise ApiError(409, "conflict", "Consentimento já revogado.")

    consent.revoked_at = datetime.now(UTC)
    record_event(
        db,
        actor_id=auth_user.id,
        action="consent.revoked",
        resource_type="consent",
        organization_id=organization_id,
        resource_id=str(consent.id),
        metadata={"type": consent.type, "version": consent.version},
        ip_address=ip_address,
        user_agent=user_agent,
    )
    db.flush()
    return ConsentResponse.model_validate(consent)
