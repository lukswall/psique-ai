import re
import unicodedata
from datetime import UTC, datetime, timedelta
from uuid import UUID

from sqlalchemy import func, select, text
from sqlalchemy.exc import DBAPIError, IntegrityError
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.errors import ApiError
from app.modules.audit.service import record_event
from app.modules.identity.auth import AuthUser
from app.modules.identity.models import User
from app.modules.identity.supabase_admin import SupabaseAdminClient
from app.modules.tenancy.models import Invite, Membership, Organization
from app.modules.tenancy.schemas import (
    InviteAcceptResponse,
    InviteCreate,
    InviteResponse,
    MemberResponse,
    MemberRoleUpdate,
    OrganizationCreate,
    OrganizationUpdate,
)

INVITE_TTL_DAYS = 7


def slugify(value: str) -> str:
    normalized = unicodedata.normalize("NFKD", value)
    ascii_value = normalized.encode("ascii", "ignore").decode("ascii")
    slug = re.sub(r"[^a-zA-Z0-9]+", "-", ascii_value).strip("-").lower()
    return slug[:80] or "organizacao"


def get_membership(
    db: Session,
    organization_id: UUID,
    user_id: UUID,
) -> Membership | None:
    return db.execute(
        select(Membership).where(
            Membership.organization_id == organization_id,
            Membership.user_id == user_id,
            Membership.status == "active",
        )
    ).scalar_one_or_none()


def require_member(db: Session, organization_id: UUID, user_id: UUID) -> Membership:
    membership = get_membership(db, organization_id, user_id)
    if membership is None:
        raise ApiError(404, "not_found", "Organização não encontrada.")
    return membership


def require_admin(db: Session, organization_id: UUID, user_id: UUID) -> Membership:
    membership = require_member(db, organization_id, user_id)
    if membership.role not in ("owner", "admin"):
        raise ApiError(403, "forbidden", "Apenas administradores podem executar esta ação.")
    return membership


def get_organization(db: Session, organization_id: UUID) -> Organization:
    organization = db.get(Organization, organization_id)
    if organization is None:
        raise ApiError(404, "not_found", "Organização não encontrada.")
    return organization


def create_organization(
    db: Session,
    auth_user: AuthUser,
    payload: OrganizationCreate,
    *,
    ip_address: str | None = None,
    user_agent: str | None = None,
) -> Organization:
    try:
        organization_id = db.execute(
            text("select app.create_organization(:name, :slug, :crp_number, :crp_uf)"),
            {
                "name": payload.name,
                "slug": slugify(payload.name),
                "crp_number": payload.crp_number,
                "crp_uf": payload.crp_uf,
            },
        ).scalar_one()
    except IntegrityError as exc:
        raise ApiError(409, "conflict", "Não foi possível criar a organização.") from exc

    organization = db.get(Organization, organization_id)
    if organization is None:
        raise ApiError(500, "organization_create_failed", "Não foi possível criar a organização.")

    record_event(
        db,
        actor_id=auth_user.id,
        action="organization.created",
        resource_type="organization",
        organization_id=organization.id,
        resource_id=str(organization.id),
        metadata={"name": organization.name},
        ip_address=ip_address,
        user_agent=user_agent,
    )
    db.flush()
    return organization


def update_organization(
    db: Session,
    auth_user: AuthUser,
    organization_id: UUID,
    payload: OrganizationUpdate,
    *,
    ip_address: str | None = None,
    user_agent: str | None = None,
) -> Organization:
    require_admin(db, organization_id, auth_user.id)
    organization = get_organization(db, organization_id)
    organization.name = payload.name
    record_event(
        db,
        actor_id=auth_user.id,
        action="organization.updated",
        resource_type="organization",
        organization_id=organization.id,
        resource_id=str(organization.id),
        metadata={"name": organization.name},
        ip_address=ip_address,
        user_agent=user_agent,
    )
    db.flush()
    return organization


def list_members(db: Session, auth_user: AuthUser, organization_id: UUID) -> list[MemberResponse]:
    require_member(db, organization_id, auth_user.id)
    rows = db.execute(
        select(Membership, User)
        .join(User, User.id == Membership.user_id)
        .where(
            Membership.organization_id == organization_id,
            Membership.status.in_(("active", "suspended")),
        )
        .order_by(User.full_name.nulls_last(), User.email)
    ).all()
    return [
        MemberResponse(
            user_id=user.id,
            email=user.email,
            full_name=user.full_name,
            role=membership.role,
            status=membership.status,
            crp_number=user.crp_number,
            crp_uf=user.crp_uf,
        )
        for membership, user in rows
    ]


def _member_response(db: Session, membership: Membership) -> MemberResponse:
    user = db.get(User, membership.user_id)
    if user is None:
        raise ApiError(404, "not_found", "Membro não encontrado.")
    return MemberResponse(
        user_id=user.id,
        email=user.email,
        full_name=user.full_name,
        role=membership.role,
        status=membership.status,
        crp_number=user.crp_number,
        crp_uf=user.crp_uf,
    )


def change_member_role(
    db: Session,
    auth_user: AuthUser,
    organization_id: UUID,
    target_user_id: UUID,
    payload: MemberRoleUpdate,
    *,
    ip_address: str | None = None,
    user_agent: str | None = None,
) -> MemberResponse:
    require_admin(db, organization_id, auth_user.id)
    target = get_membership(db, organization_id, target_user_id)
    if target is None:
        raise ApiError(404, "not_found", "Membro não encontrado.")
    if target.role == "owner":
        raise ApiError(409, "conflict", "O papel do proprietário não pode ser alterado.")

    if target.role != payload.role:
        target.role = payload.role
        record_event(
            db,
            actor_id=auth_user.id,
            action="membership.role_changed",
            resource_type="membership",
            organization_id=organization_id,
            resource_id=str(target.id),
            metadata={"user_id": str(target_user_id), "role": payload.role},
            ip_address=ip_address,
            user_agent=user_agent,
        )
        db.flush()

    return _member_response(db, target)


def remove_member(
    db: Session,
    auth_user: AuthUser,
    organization_id: UUID,
    target_user_id: UUID,
    *,
    ip_address: str | None = None,
    user_agent: str | None = None,
) -> None:
    require_admin(db, organization_id, auth_user.id)
    target = get_membership(db, organization_id, target_user_id)
    if target is None:
        raise ApiError(404, "not_found", "Membro não encontrado.")
    if target.role == "owner":
        raise ApiError(409, "conflict", "O proprietário não pode ser removido.")

    record_event(
        db,
        actor_id=auth_user.id,
        action="membership.removed",
        resource_type="membership",
        organization_id=organization_id,
        resource_id=str(target.id),
        metadata={"user_id": str(target_user_id), "role": target.role},
        ip_address=ip_address,
        user_agent=user_agent,
    )
    db.flush()
    db.delete(target)
    db.flush()


def list_invites(db: Session, auth_user: AuthUser, organization_id: UUID) -> list[InviteResponse]:
    require_admin(db, organization_id, auth_user.id)
    invites = (
        db.execute(
            select(Invite)
            .where(
                Invite.organization_id == organization_id,
                Invite.accepted_at.is_(None),
                Invite.revoked_at.is_(None),
            )
            .order_by(Invite.created_at.desc())
        )
        .scalars()
        .all()
    )
    return [InviteResponse.model_validate(invite) for invite in invites]


def create_invite(
    db: Session,
    auth_user: AuthUser,
    organization_id: UUID,
    payload: InviteCreate,
    admin_client: SupabaseAdminClient,
    settings: Settings,
    *,
    ip_address: str | None = None,
    user_agent: str | None = None,
) -> InviteResponse:
    require_admin(db, organization_id, auth_user.id)
    email = payload.email.lower()

    existing_user_id = db.execute(
        select(User.id).where(func.lower(User.email) == email)
    ).scalar_one_or_none()
    if existing_user_id is not None:
        membership = get_membership(db, organization_id, existing_user_id)
        if membership is not None:
            raise ApiError(409, "conflict", "Este e-mail já faz parte da organização.")

    pending_invite = db.execute(
        select(Invite.id).where(
            Invite.organization_id == organization_id,
            func.lower(Invite.email) == email,
            Invite.accepted_at.is_(None),
            Invite.revoked_at.is_(None),
        )
    ).scalar_one_or_none()
    if pending_invite is not None:
        raise ApiError(409, "conflict", "Já existe um convite pendente para este e-mail.")

    invite = Invite(
        organization_id=organization_id,
        email=email,
        role=payload.role,
        expires_at=datetime.now(UTC) + timedelta(days=INVITE_TTL_DAYS),
        created_by=auth_user.id,
    )
    db.add(invite)
    try:
        db.flush()
    except IntegrityError as exc:
        raise ApiError(409, "conflict", "Já existe um convite pendente para este e-mail.") from exc

    link_result = admin_client.create_invite_link(email)
    record_event(
        db,
        actor_id=auth_user.id,
        action="invite.created",
        resource_type="invite",
        organization_id=organization_id,
        resource_id=str(invite.id),
        metadata={"email": email, "role": payload.role},
        ip_address=ip_address,
        user_agent=user_agent,
    )
    db.flush()
    db.refresh(invite)

    return InviteResponse(
        id=invite.id,
        email=invite.email,
        role=invite.role,
        expires_at=invite.expires_at,
        created_at=invite.created_at,
        invite_url=link_result.url if settings.environment != "production" else None,
        email_sent=link_result.email_sent,
        existing_user=link_result.existing_user,
    )


def revoke_invite(
    db: Session,
    auth_user: AuthUser,
    organization_id: UUID,
    invite_id: UUID,
    *,
    ip_address: str | None = None,
    user_agent: str | None = None,
) -> None:
    require_admin(db, organization_id, auth_user.id)
    invite = db.get(Invite, invite_id)
    if invite is None or invite.organization_id != organization_id:
        raise ApiError(404, "not_found", "Convite não encontrado.")
    if invite.accepted_at is not None or invite.revoked_at is not None:
        raise ApiError(409, "conflict", "Convite já finalizado.")

    invite.revoked_at = datetime.now(UTC)
    record_event(
        db,
        actor_id=auth_user.id,
        action="invite.revoked",
        resource_type="invite",
        organization_id=organization_id,
        resource_id=str(invite.id),
        metadata={"email": invite.email},
        ip_address=ip_address,
        user_agent=user_agent,
    )
    db.flush()


def _map_invite_error(exc: DBAPIError) -> ApiError:
    message = str(exc.orig) if exc.orig is not None else str(exc)
    if "invite_not_found" in message:
        return ApiError(404, "not_found", "Convite não encontrado.")
    if "invite_already_accepted" in message:
        return ApiError(409, "conflict", "Este convite já foi aceito.")
    if "invite_revoked" in message:
        return ApiError(409, "conflict", "Este convite foi revogado.")
    if "invite_expired" in message:
        return ApiError(409, "conflict", "Este convite expirou.")
    if "invite_email_mismatch" in message:
        return ApiError(403, "forbidden", "Este convite pertence a outro e-mail.")
    return ApiError(400, "invalid_request", "Não foi possível aceitar o convite.")


def accept_invite(
    db: Session,
    auth_user: AuthUser,
    invite_id: UUID,
    *,
    ip_address: str | None = None,
    user_agent: str | None = None,
) -> InviteAcceptResponse:
    try:
        organization_id = db.execute(
            text("select app.accept_invite(:invite_id)"),
            {"invite_id": invite_id},
        ).scalar_one()
    except DBAPIError as exc:
        raise _map_invite_error(exc) from exc

    membership = db.execute(
        select(Membership).where(
            Membership.organization_id == organization_id,
            Membership.user_id == auth_user.id,
        )
    ).scalar_one()

    record_event(
        db,
        actor_id=auth_user.id,
        action="invite.accepted",
        resource_type="invite",
        organization_id=organization_id,
        resource_id=str(invite_id),
        metadata={"role": membership.role},
        ip_address=ip_address,
        user_agent=user_agent,
    )
    db.flush()

    return InviteAcceptResponse(
        organization_id=organization_id,
        role=membership.role,
    )
