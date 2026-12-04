from uuid import UUID

from fastapi import APIRouter, Request, Response, status

from app.api.deps import AdminClient, AppSettings, CurrentUser, DbSession
from app.modules.tenancy import service
from app.modules.tenancy.schemas import (
    InviteCreate,
    InviteResponse,
    MemberResponse,
    MemberRoleUpdate,
    OrganizationCreate,
    OrganizationResponse,
    OrganizationUpdate,
)

router = APIRouter(prefix="/organizations", tags=["organizations"])


def _request_context(request: Request) -> tuple[str | None, str | None]:
    ip_address = request.client.host if request.client else None
    return ip_address, request.headers.get("user-agent")


@router.post("", response_model=OrganizationResponse, status_code=status.HTTP_201_CREATED)
def create_organization(
    payload: OrganizationCreate,
    request: Request,
    db: DbSession,
    user: CurrentUser,
) -> OrganizationResponse:
    ip_address, user_agent = _request_context(request)
    organization = service.create_organization(
        db,
        user,
        payload,
        ip_address=ip_address,
        user_agent=user_agent,
    )
    return OrganizationResponse.model_validate(organization)


@router.get("/{organization_id}", response_model=OrganizationResponse)
def read_organization(
    organization_id: UUID,
    db: DbSession,
    user: CurrentUser,
) -> OrganizationResponse:
    service.require_member(db, organization_id, user.id)
    organization = service.get_organization(db, organization_id)
    return OrganizationResponse.model_validate(organization)


@router.patch("/{organization_id}", response_model=OrganizationResponse)
def update_organization(
    organization_id: UUID,
    payload: OrganizationUpdate,
    request: Request,
    db: DbSession,
    user: CurrentUser,
) -> OrganizationResponse:
    ip_address, user_agent = _request_context(request)
    organization = service.update_organization(
        db,
        user,
        organization_id,
        payload,
        ip_address=ip_address,
        user_agent=user_agent,
    )
    return OrganizationResponse.model_validate(organization)


@router.get("/{organization_id}/members", response_model=list[MemberResponse])
def read_members(
    organization_id: UUID,
    db: DbSession,
    user: CurrentUser,
) -> list[MemberResponse]:
    return service.list_members(db, user, organization_id)


@router.patch("/{organization_id}/members/{user_id}", response_model=MemberResponse)
def update_member_role(
    organization_id: UUID,
    user_id: UUID,
    payload: MemberRoleUpdate,
    request: Request,
    db: DbSession,
    user: CurrentUser,
) -> MemberResponse:
    ip_address, user_agent = _request_context(request)
    return service.change_member_role(
        db,
        user,
        organization_id,
        user_id,
        payload,
        ip_address=ip_address,
        user_agent=user_agent,
    )


@router.delete("/{organization_id}/members/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_member(
    organization_id: UUID,
    user_id: UUID,
    request: Request,
    db: DbSession,
    user: CurrentUser,
) -> Response:
    ip_address, user_agent = _request_context(request)
    service.remove_member(
        db,
        user,
        organization_id,
        user_id,
        ip_address=ip_address,
        user_agent=user_agent,
    )
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/{organization_id}/invites", response_model=list[InviteResponse])
def read_invites(
    organization_id: UUID,
    db: DbSession,
    user: CurrentUser,
) -> list[InviteResponse]:
    return service.list_invites(db, user, organization_id)


@router.post(
    "/{organization_id}/invites",
    response_model=InviteResponse,
    status_code=status.HTTP_201_CREATED,
)
def create_invite(
    organization_id: UUID,
    payload: InviteCreate,
    request: Request,
    db: DbSession,
    user: CurrentUser,
    admin_client: AdminClient,
    settings: AppSettings,
) -> InviteResponse:
    ip_address, user_agent = _request_context(request)
    return service.create_invite(
        db,
        user,
        organization_id,
        payload,
        admin_client,
        settings,
        ip_address=ip_address,
        user_agent=user_agent,
    )


@router.delete(
    "/{organization_id}/invites/{invite_id}",
    status_code=status.HTTP_204_NO_CONTENT,
)
def delete_invite(
    organization_id: UUID,
    invite_id: UUID,
    request: Request,
    db: DbSession,
    user: CurrentUser,
) -> Response:
    ip_address, user_agent = _request_context(request)
    service.revoke_invite(
        db,
        user,
        organization_id,
        invite_id,
        ip_address=ip_address,
        user_agent=user_agent,
    )
    return Response(status_code=status.HTTP_204_NO_CONTENT)
