"""Bootstrap a plain PostgreSQL database with the auth primitives used by Supabase.

The application migrations create policies that reference `auth.uid()`, `auth.jwt()`
and the `authenticated`/`anon` roles. Supabase provides them; CI and local test
databases need minimal equivalents before running `alembic upgrade head`.
"""

import os
import sys

import psycopg

STATEMENTS = (
    """
    do $$
    begin
      if not exists (select 1 from pg_roles where rolname = 'authenticated') then
        execute 'create role authenticated nologin';
      end if;
    end
    $$;
    """,
    """
    do $$
    begin
      if not exists (select 1 from pg_roles where rolname = 'anon') then
        execute 'create role anon nologin';
      end if;
    end
    $$;
    """,
    "create schema if not exists auth;",
    """
    create or replace function auth.jwt()
    returns jsonb
    language sql
    stable
    as $$
      select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb;
    $$;
    """,
    """
    create or replace function auth.uid()
    returns uuid
    language sql
    stable
    as $$
      select nullif(auth.jwt() ->> 'sub', '')::uuid;
    $$;
    """,
    "grant usage on schema auth to authenticated, anon;",
    "grant execute on function auth.jwt() to authenticated, anon;",
    "grant execute on function auth.uid() to authenticated, anon;",
)


def main() -> None:
    url = os.getenv("TEST_DATABASE_URL") or os.getenv("DATABASE_URL")
    if not url:
        sys.exit("Defina TEST_DATABASE_URL ou DATABASE_URL.")

    dsn = url.replace("postgresql+psycopg://", "postgresql://")
    with psycopg.connect(dsn, autocommit=True) as connection:
        for statement in STATEMENTS:
            connection.execute(statement)

    print("auth bootstrap concluído")


if __name__ == "__main__":
    main()
