"""enable row level security on invites

Revision ID: 0005_enable_rls_invites
Revises: 0004_rls_policies
Create Date: 2026-12-03

A migration 0003 criou a tabela `invites` depois do baseline de RLS da 0002.
As policies da 0004 não habilitam RLS sozinhas, então esta migration garante
que a tabela também fique protegida.
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0005_enable_rls_invites"
down_revision: str | None = "0004_rls_policies"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.execute("ALTER TABLE invites ENABLE ROW LEVEL SECURITY")


def downgrade() -> None:
    op.execute("ALTER TABLE invites DISABLE ROW LEVEL SECURITY")
