"""row level security policies and tenant functions

Revision ID: 0004_rls_policies
Revises: 0003_identity_tenancy
Create Date: 2026-12-03

"""

from collections.abc import Sequence

from alembic import op

revision: str = "0004_rls_policies"
down_revision: str | None = "0003_identity_tenancy"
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

UF_LIST = ", ".join(f"'{uf}'" for uf in UFS)


def upgrade() -> None:
    op.execute("create schema if not exists app")

    op.execute(
        """
        create or replace function app.current_email()
        returns text
        language sql
        stable
        as $$
          select lower(coalesce(auth.jwt() ->> 'email', ''));
        $$;
        """
    )

    op.execute(
        """
        create or replace function app.is_org_member(org uuid)
        returns boolean
        language sql
        stable
        security definer
        set search_path = public, pg_temp
        as $$
          select exists (
            select 1
            from memberships m
            where m.organization_id = org
              and m.user_id = auth.uid()
              and m.status = 'active'
          );
        $$;
        """
    )

    op.execute(
        """
        create or replace function app.is_org_admin(org uuid)
        returns boolean
        language sql
        stable
        security definer
        set search_path = public, pg_temp
        as $$
          select exists (
            select 1
            from memberships m
            where m.organization_id = org
              and m.user_id = auth.uid()
              and m.status = 'active'
              and m.role in ('owner', 'admin')
          );
        $$;
        """
    )

    op.execute(
        """
        create or replace function app.shares_org_with(target uuid)
        returns boolean
        language sql
        stable
        security definer
        set search_path = public, pg_temp
        as $$
          select exists (
            select 1
            from memberships mine
            join memberships theirs
              on theirs.organization_id = mine.organization_id
            where mine.user_id = auth.uid()
              and mine.status = 'active'
              and theirs.user_id = target
              and theirs.status = 'active'
          );
        $$;
        """
    )

    op.execute(
        f"""
        create or replace function app.create_organization(
          p_name text,
          p_slug text,
          p_crp_number text,
          p_crp_uf text
        )
        returns uuid
        language plpgsql
        security definer
        set search_path = public, pg_temp
        as $$
        declare
          v_user_id uuid := auth.uid();
          v_email text := app.current_email();
          v_full_name text := nullif(auth.jwt() -> 'user_metadata' ->> 'full_name', '');
          v_uf text := upper(coalesce(p_crp_uf, ''));
          v_base_slug text := coalesce(nullif(p_slug, ''), 'organizacao');
          v_slug text := v_base_slug;
          v_org_id uuid;
        begin
          if v_user_id is null then
            raise exception 'unauthenticated' using errcode = '28000';
          end if;
          if v_email = '' then
            raise exception 'missing_email' using errcode = '22023';
          end if;
          if p_crp_number is null or p_crp_number !~ '^[0-9]{{4,6}}$' then
            raise exception 'invalid_crp_number' using errcode = '22023';
          end if;
          if v_uf not in ({UF_LIST}) then
            raise exception 'invalid_crp_uf' using errcode = '22023';
          end if;

          insert into users (id, email, full_name, crp_number, crp_uf, status)
          values (v_user_id, v_email, v_full_name, p_crp_number, v_uf, 'active')
          on conflict (id) do update
            set crp_number = excluded.crp_number,
                crp_uf = excluded.crp_uf,
                full_name = coalesce(excluded.full_name, users.full_name),
                updated_at = now();

          while exists (select 1 from organizations where slug = v_slug) loop
            v_slug := v_base_slug || '-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 6);
          end loop;

          insert into organizations (id, name, slug, status)
          values (gen_random_uuid(), p_name, v_slug, 'active')
          returning id into v_org_id;

          insert into memberships (id, organization_id, user_id, role, status)
          values (gen_random_uuid(), v_org_id, v_user_id, 'owner', 'active');

          return v_org_id;
        end;
        $$;
        """
    )

    op.execute(
        """
        create or replace function app.accept_invite(p_invite_id uuid)
        returns uuid
        language plpgsql
        security definer
        set search_path = public, pg_temp
        as $$
        declare
          v_user_id uuid := auth.uid();
          v_email text := app.current_email();
          v_full_name text := nullif(auth.jwt() -> 'user_metadata' ->> 'full_name', '');
          v_invite public.invites%rowtype;
        begin
          if v_user_id is null then
            raise exception 'unauthenticated' using errcode = '28000';
          end if;
          if v_email = '' then
            raise exception 'missing_email' using errcode = '22023';
          end if;

          select * into v_invite
          from public.invites
          where id = p_invite_id
          for update;

          if not found then
            raise exception 'invite_not_found' using errcode = 'P0002';
          end if;
          if v_invite.accepted_at is not null then
            raise exception 'invite_already_accepted' using errcode = '23505';
          end if;
          if v_invite.revoked_at is not null then
            raise exception 'invite_revoked' using errcode = '23514';
          end if;
          if v_invite.expires_at < now() then
            raise exception 'invite_expired' using errcode = '23514';
          end if;
          if lower(v_invite.email) <> v_email then
            raise exception 'invite_email_mismatch' using errcode = '42501';
          end if;

          insert into public.users (id, email, full_name, status)
          values (v_user_id, v_email, v_full_name, 'active')
          on conflict (id) do update
            set email = excluded.email,
                full_name = coalesce(excluded.full_name, users.full_name),
                updated_at = now();

          insert into public.memberships (id, organization_id, user_id, role, status)
          values (gen_random_uuid(), v_invite.organization_id, v_user_id, v_invite.role, 'active')
          on conflict (organization_id, user_id) do update
            set role = excluded.role,
                status = 'active';

          update public.invites
          set accepted_at = now()
          where id = p_invite_id;

          return v_invite.organization_id;
        end;
        $$;
        """
    )

    op.execute(
        """
        create or replace function app.protect_owner_membership()
        returns trigger
        language plpgsql
        set search_path = public, pg_temp
        as $$
        begin
          if TG_OP = 'DELETE' then
            if OLD.role = 'owner'
               and OLD.status = 'active'
               and exists (select 1 from organizations where id = OLD.organization_id) then
              raise exception 'cannot_remove_owner' using errcode = '23514';
            end if;
            return OLD;
          end if;

          if OLD.role = 'owner' and (NEW.role <> 'owner' or NEW.status <> 'active') then
            raise exception 'cannot_change_owner' using errcode = '23514';
          end if;

          if OLD.role <> 'owner' and NEW.role = 'owner' then
            raise exception 'cannot_promote_to_owner' using errcode = '23514';
          end if;

          return NEW;
        end;
        $$;
        """
    )

    op.execute(
        """
        create trigger trg_protect_owner_membership
        before update or delete on memberships
        for each row execute function app.protect_owner_membership();
        """
    )

    op.execute(
        """
        create policy organizations_select_member on organizations
        for select to authenticated
        using (app.is_org_member(id));
        """
    )
    op.execute(
        """
        create policy organizations_update_admin on organizations
        for update to authenticated
        using (app.is_org_admin(id))
        with check (app.is_org_admin(id));
        """
    )

    op.execute(
        """
        create policy users_select_self_or_shared on users
        for select to authenticated
        using (id = auth.uid() or app.shares_org_with(id));
        """
    )
    op.execute(
        """
        create policy users_insert_self on users
        for insert to authenticated
        with check (id = auth.uid() and lower(email) = app.current_email());
        """
    )
    op.execute(
        """
        create policy users_update_self on users
        for update to authenticated
        using (id = auth.uid())
        with check (id = auth.uid());
        """
    )

    op.execute(
        """
        create policy memberships_select_member on memberships
        for select to authenticated
        using (app.is_org_member(organization_id));
        """
    )
    op.execute(
        """
        create policy memberships_insert_admin on memberships
        for insert to authenticated
        with check (app.is_org_admin(organization_id));
        """
    )
    op.execute(
        """
        create policy memberships_update_admin on memberships
        for update to authenticated
        using (app.is_org_admin(organization_id))
        with check (app.is_org_admin(organization_id));
        """
    )
    op.execute(
        """
        create policy memberships_delete_admin on memberships
        for delete to authenticated
        using (app.is_org_admin(organization_id));
        """
    )

    op.execute(
        """
        create policy invites_select_admin_or_invitee on invites
        for select to authenticated
        using (app.is_org_admin(organization_id) or lower(email) = app.current_email());
        """
    )
    op.execute(
        """
        create policy invites_insert_admin on invites
        for insert to authenticated
        with check (app.is_org_admin(organization_id));
        """
    )
    op.execute(
        """
        create policy invites_update_admin on invites
        for update to authenticated
        using (app.is_org_admin(organization_id))
        with check (app.is_org_admin(organization_id));
        """
    )
    op.execute(
        """
        create policy invites_delete_admin on invites
        for delete to authenticated
        using (app.is_org_admin(organization_id));
        """
    )

    op.execute(
        """
        create policy audit_events_insert_actor on audit_events
        for insert to authenticated
        with check (
          actor_id = auth.uid()
          and (organization_id is null or app.is_org_member(organization_id))
        );
        """
    )
    op.execute(
        """
        create policy audit_events_select_admin on audit_events
        for select to authenticated
        using (
          (organization_id is not null and app.is_org_admin(organization_id))
          or (organization_id is null and actor_id = auth.uid())
        );
        """
    )

    op.execute("grant usage on schema public, app to authenticated")
    op.execute(
        """
        grant select, update (name, updated_at) on organizations to authenticated;
        grant select, insert on users to authenticated;
        grant update (full_name, crp_number, crp_uf, updated_at) on users to authenticated;
        grant select, insert, update, delete on memberships to authenticated;
        grant select, insert, update, delete on invites to authenticated;
        grant select, insert on audit_events to authenticated;
        grant execute on all functions in schema app to authenticated;
        """
    )

    op.execute(
        """
        revoke all on function app.create_organization(text, text, text, text) from public;
        revoke all on function app.accept_invite(uuid) from public;
        grant execute on function app.create_organization(text, text, text, text) to authenticated;
        grant execute on function app.accept_invite(uuid) to authenticated;
        """
    )


def downgrade() -> None:
    op.execute("drop trigger if exists trg_protect_owner_membership on memberships")

    for policy, table in (
        ("organizations_select_member", "organizations"),
        ("organizations_update_admin", "organizations"),
        ("users_select_self_or_shared", "users"),
        ("users_insert_self", "users"),
        ("users_update_self", "users"),
        ("memberships_select_member", "memberships"),
        ("memberships_insert_admin", "memberships"),
        ("memberships_update_admin", "memberships"),
        ("memberships_delete_admin", "memberships"),
        ("invites_select_admin_or_invitee", "invites"),
        ("invites_insert_admin", "invites"),
        ("invites_update_admin", "invites"),
        ("invites_delete_admin", "invites"),
        ("audit_events_insert_actor", "audit_events"),
        ("audit_events_select_admin", "audit_events"),
    ):
        op.execute(f"drop policy if exists {policy} on {table}")

    op.execute(
        """
        revoke all on function app.create_organization(text, text, text, text) from authenticated;
        revoke all on function app.accept_invite(uuid) from authenticated;
        revoke all on function app.protect_owner_membership() from authenticated;
        revoke all on function app.current_email() from authenticated;
        revoke all on function app.is_org_member(uuid) from authenticated;
        revoke all on function app.is_org_admin(uuid) from authenticated;
        revoke all on function app.shares_org_with(uuid) from authenticated;
        """
    )
    op.execute(
        """
        drop function if exists app.protect_owner_membership();
        drop function if exists app.accept_invite(uuid);
        drop function if exists app.create_organization(text, text, text, text);
        drop function if exists app.shares_org_with(uuid);
        drop function if exists app.is_org_admin(uuid);
        drop function if exists app.is_org_member(uuid);
        drop function if exists app.current_email();
        """
    )
    op.execute("drop schema if exists app")
