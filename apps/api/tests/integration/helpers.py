import json
import uuid
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from typing import Any

from app.modules.identity.auth import AuthUser
from sqlalchemy import text
from sqlalchemy.orm import Session


@dataclass(frozen=True)
class SyntheticUser:
    id: uuid.UUID
    email: str
    full_name: str


def make_user(prefix: str) -> SyntheticUser:
    return SyntheticUser(
        id=uuid.uuid4(),
        email=f"{prefix}@example.com",
        full_name=f"Usuário {prefix.title()}",
    )


def auth_user(user: SyntheticUser) -> AuthUser:
    return AuthUser(
        id=user.id,
        email=user.email,
        full_name=user.full_name,
        claims={
            "sub": str(user.id),
            "email": user.email,
            "user_metadata": {"full_name": user.full_name},
        },
    )


def _claims(user: SyntheticUser) -> str:
    return json.dumps(
        {
            "sub": str(user.id),
            "email": user.email,
            "role": "authenticated",
            "aud": "authenticated",
            "user_metadata": {"full_name": user.full_name},
        },
        separators=(",", ":"),
    )


def as_user(db: Session, user: SyntheticUser) -> None:
    db.expire_all()
    db.execute(text("reset role"))
    db.execute(text("set local role authenticated"))
    db.execute(
        text("select set_config('request.jwt.claims', :claims, true)"),
        {"claims": _claims(user)},
    )


def as_anon(db: Session) -> None:
    db.expire_all()
    db.execute(text("reset role"))
    db.execute(text("set local role anon"))
    db.execute(text("select set_config('request.jwt.claims', '{}', true)"))


def as_admin(db: Session) -> None:
    db.expire_all()
    db.execute(text("reset role"))
    db.execute(text("select set_config('request.jwt.claims', '', true)"))


def create_org(
    db: Session,
    *,
    name: str = "Clínica Aurora",
    slug: str = "clinica-aurora",
    crp_number: str = "12345",
    crp_uf: str = "SP",
) -> uuid.UUID:
    result: uuid.UUID = db.execute(
        text("select app.create_organization(:name, :slug, :crp_number, :crp_uf)"),
        {
            "name": name,
            "slug": slug,
            "crp_number": crp_number,
            "crp_uf": crp_uf,
        },
    ).scalar_one()
    return result


def insert_invite(
    db: Session,
    *,
    organization_id: uuid.UUID,
    email: str,
    role: str = "psychologist",
    created_by: uuid.UUID | None = None,
    expires_at: datetime | None = None,
) -> uuid.UUID:
    result: uuid.UUID = db.execute(
        text(
            """
            insert into invites
              (id, organization_id, email, role, expires_at, created_by)
            values
              (gen_random_uuid(), :organization_id, :email, :role, :expires_at, :created_by)
            returning id
            """
        ),
        {
            "organization_id": organization_id,
            "email": email.lower(),
            "role": role,
            "expires_at": expires_at or datetime.now(UTC) + timedelta(days=7),
            "created_by": created_by,
        },
    ).scalar_one()
    return result


def accept_invite(db: Session, invite_id: uuid.UUID) -> uuid.UUID:
    result: uuid.UUID = db.execute(
        text("select app.accept_invite(:invite_id)"),
        {"invite_id": invite_id},
    ).scalar_one()
    return result


def scalar(db: Session, statement: str, **params: Any) -> Any:
    return db.execute(text(statement), params).scalar()
