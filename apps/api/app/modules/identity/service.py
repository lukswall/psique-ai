from sqlalchemy import func, select
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.orm import Session

from app.core.errors import ApiError
from app.modules.identity.auth import AuthUser
from app.modules.identity.models import User
from app.modules.identity.schemas import (
    MembershipSummary,
    MeResponse,
    PendingInviteSummary,
    UpdateMeRequest,
    UserProfile,
)
from app.modules.tenancy.models import Invite, Membership, Organization


def ensure_user(db: Session, auth_user: AuthUser) -> User:
    statement = (
        pg_insert(User)
        .values(
            id=auth_user.id,
            email=auth_user.email,
            full_name=auth_user.full_name,
            status="active",
        )
        .on_conflict_do_nothing(index_elements=[User.id])
    )
    db.execute(statement)
    user = db.get(User, auth_user.id)
    if user is None:
        raise ApiError(500, "user_provision_failed", "Não foi possível provisionar o usuário.")
    return user


def get_me(db: Session, auth_user: AuthUser) -> MeResponse:
    user = ensure_user(db, auth_user)

    membership_rows = db.execute(
        select(Membership, Organization)
        .join(Organization, Organization.id == Membership.organization_id)
        .where(
            Membership.user_id == auth_user.id,
            Membership.status == "active",
            Organization.status == "active",
        )
        .order_by(Organization.name)
    ).all()

    invite_rows = db.execute(
        select(Invite, Organization)
        .join(Organization, Organization.id == Invite.organization_id)
        .where(
            func.lower(Invite.email) == auth_user.email,
            Invite.accepted_at.is_(None),
            Invite.revoked_at.is_(None),
            Invite.expires_at > func.now(),
        )
        .order_by(Invite.created_at.desc())
    ).all()

    memberships = [
        MembershipSummary(
            organization_id=organization.id,
            organization_name=organization.name,
            organization_slug=organization.slug,
            role=membership.role,
            status=membership.status,
        )
        for membership, organization in membership_rows
    ]
    pending_invites = [
        PendingInviteSummary(
            id=invite.id,
            organization_id=organization.id,
            organization_name=organization.name,
            role=invite.role,
            expires_at=invite.expires_at,
        )
        for invite, organization in invite_rows
    ]

    return MeResponse(
        user=UserProfile.model_validate(user) if user is not None else None,
        memberships=memberships,
        pending_invites=pending_invites,
        needs_onboarding=not memberships and not pending_invites,
    )


def update_me(db: Session, auth_user: AuthUser, payload: UpdateMeRequest) -> UserProfile:
    user = ensure_user(db, auth_user)

    if payload.full_name is not None:
        user.full_name = payload.full_name
    if payload.crp_number is not None and payload.crp_uf is not None:
        user.crp_number = payload.crp_number
        user.crp_uf = payload.crp_uf

    db.flush()
    return UserProfile.model_validate(user)
