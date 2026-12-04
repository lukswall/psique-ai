from uuid import UUID

from fastapi import APIRouter, Request

from app.api.deps import CurrentUser, DbSession
from app.modules.tenancy import service
from app.modules.tenancy.schemas import InviteAcceptResponse

router = APIRouter(prefix="/invites", tags=["invites"])


@router.post("/{invite_id}/accept", response_model=InviteAcceptResponse)
def accept_invite(
    invite_id: UUID,
    request: Request,
    db: DbSession,
    user: CurrentUser,
) -> InviteAcceptResponse:
    ip_address = request.client.host if request.client else None
    return service.accept_invite(
        db,
        user,
        invite_id,
        ip_address=ip_address,
        user_agent=request.headers.get("user-agent"),
    )
