from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Query, Request, status

from app.api.deps import CurrentUser, DbSession
from app.modules.assessments import service
from app.modules.assessments.schemas import (
    AssessmentCreate,
    AssessmentDetailResponse,
    AssessmentSummaryResponse,
)

router = APIRouter(prefix="/organizations/{organization_id}/assessments", tags=["assessments"])


def _request_context(request: Request) -> tuple[str | None, str | None]:
    ip_address = request.client.host if request.client else None
    return ip_address, request.headers.get("user-agent")


@router.get("", response_model=list[AssessmentSummaryResponse])
def list_assessments(
    organization_id: UUID,
    db: DbSession,
    user: CurrentUser,
    patient_id: Annotated[UUID | None, Query()] = None,
    limit: Annotated[int, Query(ge=1, le=100)] = 50,
) -> list[AssessmentSummaryResponse]:
    return service.list_assessments(
        db,
        user,
        organization_id,
        patient_id=patient_id,
        limit=limit,
    )


@router.post("", response_model=AssessmentDetailResponse, status_code=status.HTTP_201_CREATED)
def create_assessment(
    organization_id: UUID,
    payload: AssessmentCreate,
    request: Request,
    db: DbSession,
    user: CurrentUser,
) -> AssessmentDetailResponse:
    ip_address, user_agent = _request_context(request)
    return service.create_assessment(
        db,
        user,
        organization_id,
        payload,
        ip_address=ip_address,
        user_agent=user_agent,
    )


@router.get("/{assessment_id}", response_model=AssessmentDetailResponse)
def read_assessment(
    organization_id: UUID,
    assessment_id: UUID,
    db: DbSession,
    user: CurrentUser,
) -> AssessmentDetailResponse:
    return service.get_assessment_detail(db, user, organization_id, assessment_id)
