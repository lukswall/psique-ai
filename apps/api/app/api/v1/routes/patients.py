from uuid import UUID

from fastapi import APIRouter, Query, Request, status

from app.api.deps import CurrentUser, DbSession
from app.modules.patients import service
from app.modules.patients.schemas import (
    ConsentCreate,
    ConsentResponse,
    PatientCreate,
    PatientResponse,
    PatientUpdate,
)

router = APIRouter(prefix="/organizations/{organization_id}/patients", tags=["patients"])


def _request_context(request: Request) -> tuple[str | None, str | None]:
    ip_address = request.client.host if request.client else None
    return ip_address, request.headers.get("user-agent")


@router.get("", response_model=list[PatientResponse])
def list_patients(
    organization_id: UUID,
    db: DbSession,
    user: CurrentUser,
    query: str | None = Query(default=None, max_length=120),
    limit: int = Query(default=50, ge=1, le=100),
) -> list[PatientResponse]:
    return service.list_patients(
        db,
        user,
        organization_id,
        query=query,
        limit=limit,
    )


@router.post("", response_model=PatientResponse, status_code=status.HTTP_201_CREATED)
def create_patient(
    organization_id: UUID,
    payload: PatientCreate,
    request: Request,
    db: DbSession,
    user: CurrentUser,
) -> PatientResponse:
    ip_address, user_agent = _request_context(request)
    return service.create_patient(
        db,
        user,
        organization_id,
        payload,
        ip_address=ip_address,
        user_agent=user_agent,
    )


@router.get("/{patient_id}", response_model=PatientResponse)
def read_patient(
    organization_id: UUID,
    patient_id: UUID,
    db: DbSession,
    user: CurrentUser,
) -> PatientResponse:
    return service.get_patient_detail(db, user, organization_id, patient_id)


@router.patch("/{patient_id}", response_model=PatientResponse)
def update_patient(
    organization_id: UUID,
    patient_id: UUID,
    payload: PatientUpdate,
    request: Request,
    db: DbSession,
    user: CurrentUser,
) -> PatientResponse:
    ip_address, user_agent = _request_context(request)
    return service.update_patient(
        db,
        user,
        organization_id,
        patient_id,
        payload,
        ip_address=ip_address,
        user_agent=user_agent,
    )


@router.post(
    "/{patient_id}/consents",
    response_model=ConsentResponse,
    status_code=status.HTTP_201_CREATED,
)
def grant_consent(
    organization_id: UUID,
    patient_id: UUID,
    payload: ConsentCreate,
    request: Request,
    db: DbSession,
    user: CurrentUser,
) -> ConsentResponse:
    ip_address, user_agent = _request_context(request)
    return service.grant_consent(
        db,
        user,
        organization_id,
        patient_id,
        payload,
        ip_address=ip_address,
        user_agent=user_agent,
    )


@router.post(
    "/{patient_id}/consents/{consent_id}/revoke",
    response_model=ConsentResponse,
)
def revoke_consent(
    organization_id: UUID,
    patient_id: UUID,
    consent_id: UUID,
    request: Request,
    db: DbSession,
    user: CurrentUser,
) -> ConsentResponse:
    ip_address, user_agent = _request_context(request)
    return service.revoke_consent(
        db,
        user,
        organization_id,
        patient_id,
        consent_id,
        ip_address=ip_address,
        user_agent=user_agent,
    )
