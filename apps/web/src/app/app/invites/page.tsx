import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Mail } from "lucide-react";

import { InviteForm } from "@/components/app/invite-form";
import { RevokeInviteButton } from "@/components/app/revoke-invite-button";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { apiRequest } from "@/lib/api/client";
import type { Invite } from "@/lib/api/types";
import { getAppContext } from "@/lib/auth/context";
import { formatDate, roleLabel } from "@/lib/format";

// Página autenticada: depende de sessão e API por requisição.
export const instant = false;

export const metadata: Metadata = {
  title: "Convites",
};

export default async function InvitesPage() {
  const { activeMembership, accessToken, isAdmin } = await getAppContext();

  if (!activeMembership) {
    redirect("/app");
  }

  if (!isAdmin) {
    return (
      <div className="mx-auto max-w-2xl space-y-4">
        <h1 className="text-2xl font-semibold tracking-tight">Convites</h1>
        <Alert tone="error">
          Apenas proprietários e administradores podem gerenciar convites desta organização.
        </Alert>
      </div>
    );
  }

  const invites = await apiRequest<Invite[]>(
    `/organizations/${activeMembership.organization_id}/invites`,
    { token: accessToken },
  );

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <p className="text-sm font-medium text-primary">{activeMembership.organization_name}</p>
        <h1 className="text-3xl font-semibold tracking-tight">Convites</h1>
        <p className="max-w-2xl text-muted-foreground">
          Convide profissionais para a organização. O papel define o que cada pessoa pode fazer.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Mail aria-hidden="true" className="size-5 text-primary" />
            Novo convite
          </CardTitle>
          <CardDescription>
            O convite expira em 7 dias. Você pode revogá-lo antes do aceite.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <InviteForm organizationId={activeMembership.organization_id} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Convites pendentes</CardTitle>
          <CardDescription>
            {invites.length === 0
              ? "Nenhum convite pendente."
              : `${invites.length} convite(s) aguardando aceite.`}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {invites.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Os convites criados aparecerão aqui até serem aceitos ou revogados.
            </p>
          ) : (
            <ul className="divide-y">
              {invites.map((invite) => (
                <li
                  key={invite.id}
                  className="flex flex-col gap-3 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 space-y-1">
                    <p className="truncate font-medium">{invite.email}</p>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                      <Badge variant="secondary">{roleLabel(invite.role)}</Badge>
                      <span>Criado em {formatDate(invite.created_at)}</span>
                      <span>Expira em {formatDate(invite.expires_at)}</span>
                    </div>
                  </div>
                  <RevokeInviteButton
                    organizationId={activeMembership.organization_id}
                    inviteId={invite.id}
                    email={invite.email}
                  />
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
