"""invite discovery and audit visibility for the actor

Revision ID: 0006_invite_discovery
Revises: 0005_enable_rls_invites
Create Date: 2026-12-03

Convidados ainda não são membros e precisam enxergar o nome da organização
para aceitar o convite. O ator também precisa enxergar o próprio evento de
auditoria; sem isso, `INSERT ... RETURNING` falha na policy de SELECT.
"""

from collections.abc import Sequence

from alembic import op

revision: str = "0006_invite_discovery"
down_revision: str | None = "0005_enable_rls_invites"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.execute(
        """
        create or replace function app.has_pending_invite(org uuid)
        returns boolean
        language sql
        stable
        security definer
        set search_path = public, pg_temp
        as $$
          select exists (
            select 1
            from invites i
            where i.organization_id = org
              and lower(i.email) = app.current_email()
              and i.accepted_at is null
              and i.revoked_at is null
              and i.expires_at > now()
          );
        $$;
        """
    )
    op.execute(
        """
        create policy organizations_select_invitee on organizations
        for select to authenticated
        using (app.has_pending_invite(id));
        """
    )
    op.execute(
        """
        create policy audit_events_select_actor on audit_events
        for select to authenticated
        using (actor_id = auth.uid());
        """
    )
    op.execute("grant execute on function app.has_pending_invite(uuid) to authenticated")


def downgrade() -> None:
    op.execute("drop policy if exists audit_events_select_actor on audit_events")
    op.execute("drop policy if exists organizations_select_invitee on organizations")
    op.execute("drop function if exists app.has_pending_invite(uuid)")
