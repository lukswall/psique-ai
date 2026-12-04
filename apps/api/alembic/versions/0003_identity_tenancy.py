"""identity and tenancy: crp, invites and constraints

Revision ID: 0003_identity_tenancy
Revises: 0002_enable_rls
Create Date: 2026-12-03

"""

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "0003_identity_tenancy"
down_revision: str | None = "0002_enable_rls"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

UFS = (
    "AC",
    "AL",
    "AP",
    "AM",
    "BA",
    "CE",
    "DF",
    "ES",
    "GO",
    "MA",
    "MT",
    "MS",
    "MG",
    "PA",
    "PB",
    "PR",
    "PE",
    "PI",
    "RJ",
    "RN",
    "RS",
    "RO",
    "RR",
    "SC",
    "SP",
    "SE",
    "TO",
)


def upgrade() -> None:
    op.add_column("users", sa.Column("crp_number", sa.String(length=10), nullable=True))
    op.add_column("users", sa.Column("crp_uf", sa.String(length=2), nullable=True))
    op.create_check_constraint(
        "ck_users_crp_uf",
        "users",
        "crp_uf IS NULL OR crp_uf IN ({})".format(", ".join(f"'{uf}'" for uf in UFS)),
    )
    op.create_check_constraint(
        "ck_users_crp_number",
        "users",
        "crp_number IS NULL OR crp_number ~ '^[0-9]{4,6}$'",
    )

    op.drop_index("ix_users_email", table_name="users")
    op.create_index(
        "ux_users_email_lower",
        "users",
        [sa.text("lower(email)")],
        unique=True,
    )

    op.create_check_constraint(
        "ck_memberships_role",
        "memberships",
        "role IN ('owner', 'admin', 'psychologist')",
    )
    op.create_check_constraint(
        "ck_memberships_status",
        "memberships",
        "status IN ('active', 'suspended', 'removed')",
    )
    op.create_index(
        "ux_memberships_one_owner",
        "memberships",
        ["organization_id"],
        unique=True,
        postgresql_where=sa.text("role = 'owner' AND status = 'active'"),
    )

    op.create_table(
        "invites",
        sa.Column("id", sa.Uuid(), nullable=False),
        sa.Column("organization_id", sa.Uuid(), nullable=False),
        sa.Column("email", sa.String(length=320), nullable=False),
        sa.Column("role", sa.String(length=30), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("accepted_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("revoked_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_by", sa.Uuid(), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(["organization_id"], ["organizations.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["created_by"], ["users.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
        sa.CheckConstraint("role IN ('admin', 'psychologist')", name="ck_invites_role"),
        sa.CheckConstraint("email = lower(email)", name="ck_invites_email_lower"),
    )
    op.create_index("ix_invites_organization_id", "invites", ["organization_id"])
    op.create_index(
        "ix_invites_email_lower",
        "invites",
        [sa.text("lower(email)")],
    )
    op.create_index(
        "ux_invites_pending",
        "invites",
        ["organization_id", sa.text("lower(email)")],
        unique=True,
        postgresql_where=sa.text("accepted_at IS NULL AND revoked_at IS NULL"),
    )


def downgrade() -> None:
    op.drop_index("ux_invites_pending", table_name="invites")
    op.drop_index("ix_invites_email_lower", table_name="invites")
    op.drop_index("ix_invites_organization_id", table_name="invites")
    op.drop_table("invites")

    op.drop_index("ux_memberships_one_owner", table_name="memberships")
    op.drop_constraint("ck_memberships_status", "memberships", type_="check")
    op.drop_constraint("ck_memberships_role", "memberships", type_="check")

    op.drop_index("ux_users_email_lower", table_name="users")
    op.create_index("ix_users_email", "users", ["email"], unique=True)

    op.drop_constraint("ck_users_crp_number", "users", type_="check")
    op.drop_constraint("ck_users_crp_uf", "users", type_="check")
    op.drop_column("users", "crp_uf")
    op.drop_column("users", "crp_number")
