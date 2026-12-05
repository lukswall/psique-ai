from uuid import UUID

from fastapi import APIRouter, Query, Request, status

from app.api.deps import CurrentUser, DbSession
from app.modules.cases import service
from app.modules.cases.schemas import CaseCreate, CaseResponse, CaseUpdate

router = APIRouter(prefix="/organizations/{organization_id}/cases", tags=["cases"])


def _request_context(request: Request) -> tuple[str | None, str | None]:
    ip_address = request.client.host if request.client else None
    return ip_address, request.headers.get("user-agent")


@router.get("", response_model=list[CaseResponse])
def list_cases(
    organization_id: UUID,
    db: DbSession,
    user: CurrentUser,
    patient_id: UUID | None = None,
    limit: int = Query(default=100, ge=1, le=200),
) -> list[CaseResponse]:
    return service.list_cases(
        db,
        user,
        organization_id,
        patient_id=patient_id,
        limit=limit,
    )


@router.post("", response_model=CaseResponse, status_code=status.HTTP_201_CREATED)
def create_case(
    organization_id: UUID,
    payload: CaseCreate,
    request: Request,
    db: DbSession,
    user: CurrentUser,
) -> CaseResponse:
    ip_address, user_agent = _request_context(request)
    return service.create_case(
        db,
        user,
        organization_id,
        payload,
        ip_address=ip_address,
        user_agent=user_agent,
    )


@router.get("/{case_id}", response_model=CaseResponse)
def read_case(
    organization_id: UUID,
    case_id: UUID,
    db: DbSession,
    user: CurrentUser,
) -> CaseResponse:
    return service.get_case_detail(db, user, organization_id, case_id)


@router.patch("/{case_id}", response_model=CaseResponse)
def update_case(
    organization_id: UUID,
    case_id: UUID,
    payload: CaseUpdate,
    request: Request,
    db: DbSession,
    user: CurrentUser,
) -> CaseResponse:
    ip_address, user_agent = _request_context(request)
    return service.update_case(
        db,
        user,
        organization_id,
        case_id,
        payload,
        ip_address=ip_address,
        user_agent=user_agent,
    )


@router.post("/{case_id}/close", response_model=CaseResponse)
def close_case(
    organization_id: UUID,
    case_id: UUID,
    request: Request,
    db: DbSession,
    user: CurrentUser,
) -> CaseResponse:
    ip_address, user_agent = _request_context(request)
    return service.close_case(
        db,
        user,
        organization_id,
        case_id,
        ip_address=ip_address,
        user_agent=user_agent,
    )


@router.post("/{case_id}/reopen", response_model=CaseResponse)
def reopen_case(
    organization_id: UUID,
    case_id: UUID,
    request: Request,
    db: DbSession,
    user: CurrentUser,
) -> CaseResponse:
    ip_address, user_agent = _request_context(request)
    return service.reopen_case(
        db,
        user,
        organization_id,
        case_id,
        ip_address=ip_address,
        user_agent=user_agent,
    )
