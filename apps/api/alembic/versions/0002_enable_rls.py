"""enable row level security on tenant tables

Revision ID: 0002_enable_rls
Revises: 0001_initial
Create Date: 2026-12-03

Baseline deny-all: sem policies, anon/authenticated não leem nem escrevem.
As policies por tenant serão adicionadas no Sprint 1. O backend usa a role
proprietária das tabelas e, portanto, não é afetado por este baseline.
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0002_enable_rls"
down_revision: str | None = "0001_initial"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

TENANT_TABLES = ("organizations", "users", "memberships", "audit_events")


def upgrade() -> None:
    for table in TENANT_TABLES:
        op.execute(f"ALTER TABLE {table} ENABLE ROW LEVEL SECURITY")


def downgrade() -> None:
    for table in TENANT_TABLES:
        op.execute(f"ALTER TABLE {table} DISABLE ROW LEVEL SECURITY")
