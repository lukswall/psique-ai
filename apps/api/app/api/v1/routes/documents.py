from uuid import UUID

from fastapi import APIRouter, Query, Request, Response, status

from app.api.deps import CurrentUser, DbSession
from app.modules.documents import service
from app.modules.documents.schemas import (
    DocumentCreate,
    DocumentDetailResponse,
    DocumentResponse,
    DocumentTemplateResponse,
    DocumentUpdate,
)

router = APIRouter(prefix="/organizations/{organization_id}", tags=["documents"])


def _request_context(request: Request) -> tuple[str | None, str | None]:
    ip_address = request.client.host if request.client else None
    return ip_address, request.headers.get("user-agent")


@router.get("/document-templates", response_model=list[DocumentTemplateResponse])
def list_templates(
    organization_id: UUID,
    db: DbSession,
    user: CurrentUser,
) -> list[DocumentTemplateResponse]:
    return service.list_templates(db, user, organization_id)


@router.get("/documents", response_model=list[DocumentResponse])
def list_documents(
    organization_id: UUID,
    db: DbSession,
    user: CurrentUser,
    case_id: UUID | None = None,
    limit: int = Query(default=100, ge=1, le=200),
) -> list[DocumentResponse]:
    return service.list_documents(
        db,
        user,
        organization_id,
        case_id=case_id,
        limit=limit,
    )


@router.post(
    "/documents",
    response_model=DocumentDetailResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_document(
    organization_id: UUID,
    payload: DocumentCreate,
    request: Request,
    db: DbSession,
    user: CurrentUser,
) -> DocumentDetailResponse:
    ip_address, user_agent = _request_context(request)
    return service.create_document(
        db,
        user,
        organization_id,
        payload,
        ip_address=ip_address,
        user_agent=user_agent,
    )


@router.get("/documents/{document_id}", response_model=DocumentDetailResponse)
def read_document(
    organization_id: UUID,
    document_id: UUID,
    db: DbSession,
    user: CurrentUser,
) -> DocumentDetailResponse:
    return service.get_document(db, user, organization_id, document_id)


@router.patch("/documents/{document_id}", response_model=DocumentDetailResponse)
def update_document(
    organization_id: UUID,
    document_id: UUID,
    payload: DocumentUpdate,
    request: Request,
    db: DbSession,
    user: CurrentUser,
) -> DocumentDetailResponse:
    ip_address, user_agent = _request_context(request)
    return service.update_document(
        db,
        user,
        organization_id,
        document_id,
        payload,
        ip_address=ip_address,
        user_agent=user_agent,
    )


@router.post("/documents/{document_id}/export")
def export_document(
    organization_id: UUID,
    document_id: UUID,
    request: Request,
    db: DbSession,
    user: CurrentUser,
    format: str = Query(default="docx"),
) -> Response:
    ip_address, user_agent = _request_context(request)
    payload, filename, media_type = service.export_document(
        db,
        user,
        organization_id,
        document_id,
        fmt=format,
        ip_address=ip_address,
        user_agent=user_agent,
    )
    return Response(
        content=payload,
        media_type=media_type,
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
            "Cache-Control": "no-store",
            "X-Content-Type-Options": "nosniff",
        },
    )
