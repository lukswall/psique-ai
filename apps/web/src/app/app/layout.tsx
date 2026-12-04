import Link from "next/link";
import type { ReactNode } from "react";
import { ShieldCheck } from "lucide-react";

import { AppNav } from "@/components/app/app-nav";
import { OrganizationSwitcher } from "@/components/app/organization-switcher";
import { SignOutButton } from "@/components/app/sign-out-button";
import { Badge } from "@/components/ui/badge";
import { getAppContext } from "@/lib/auth/context";
import { initials, roleLabel } from "@/lib/format";

// O shell autenticado depende de cookies e da API para cada requisição.
export const instant = false;

export default async function AppLayout({ children }: { children: ReactNode }) {
  const { me, activeMembership, isAdmin } = await getAppContext();
  const user = me.user;

  return (
    <div className="min-h-screen bg-muted/30">
      <header className="border-b bg-background lg:hidden">
        <div className="flex items-center justify-between px-4 py-3">
          <Link href="/app" className="text-lg font-semibold tracking-tight">
            Psique AI
          </Link>
          <div className="flex items-center gap-2 text-sm">
            <span className="max-w-40 truncate text-muted-foreground">
              {user?.full_name ?? user?.email}
            </span>
            <SignOutButton />
          </div>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-7xl">
        <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r bg-background lg:flex">
          <div className="border-b px-5 py-5">
            <Link href="/app" className="text-lg font-semibold tracking-tight">
              Psique AI
            </Link>
            <p className="mt-1 text-xs text-muted-foreground">Documentação clínica responsável</p>
          </div>

          <div className="flex-1 space-y-4 overflow-y-auto p-4">
            {activeMembership ? (
              <div className="space-y-2 rounded-lg border bg-muted/40 p-3">
                <p className="truncate text-sm font-medium">{activeMembership.organization_name}</p>
                <Badge variant="secondary">{roleLabel(activeMembership.role)}</Badge>
                <OrganizationSwitcher
                  memberships={me.memberships}
                  activeId={activeMembership.organization_id}
                />
              </div>
            ) : (
              <div className="rounded-lg border border-dashed p-3 text-sm text-muted-foreground">
                Nenhuma organização ativa
              </div>
            )}

            <AppNav isAdmin={isAdmin} hasOrganization={Boolean(activeMembership)} />
          </div>

          <div className="border-t p-4">
            <div className="mb-3 flex items-center gap-3">
              <span
                aria-hidden="true"
                className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary"
              >
                {initials(user?.full_name, user?.email ?? "")}
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">{user?.full_name ?? "Profissional"}</p>
                <p className="truncate text-xs text-muted-foreground">{user?.email}</p>
              </div>
            </div>
            <SignOutButton />
          </div>
        </aside>

        <div className="min-w-0 flex-1">
          <div className="border-b bg-background px-4 py-2 lg:hidden">
            <AppNav isAdmin={isAdmin} hasOrganization={Boolean(activeMembership)} />
          </div>

          <main className="px-4 py-6 sm:px-6 lg:px-8 lg:py-10">{children}</main>

          <footer className="border-t px-4 py-4 text-xs text-muted-foreground sm:px-6 lg:px-8">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck aria-hidden="true" className="size-3.5" />
              Ambiente de desenvolvimento. Use apenas dados sintéticos.
            </span>
          </footer>
        </div>
      </div>
    </div>
  );
}
