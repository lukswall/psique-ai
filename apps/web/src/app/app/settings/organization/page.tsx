import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Building2, ShieldCheck, Users } from "lucide-react";

import { MemberActions } from "@/components/app/member-actions";
import { OrganizationForm } from "@/components/app/organization-form";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { apiRequest } from "@/lib/api/client";
import type { Member, Organization } from "@/lib/api/types";
import { getAppContext } from "@/lib/auth/context";
import { formatCrp } from "@/lib/validation/crp";
import { roleLabel } from "@/lib/format";

// Página autenticada: depende de sessão e API por requisição.
export const instant = false;

export const metadata: Metadata = {
  title: "Organização",
};

export default async function OrganizationSettingsPage() {
  const { me, activeMembership, accessToken, isAdmin } = await getAppContext();

  if (!activeMembership) {
    redirect("/app");
  }

  const organizationId = activeMembership.organization_id;
  const [organization, members] = await Promise.all([
    apiRequest<Organization>(`/organizations/${organizationId}`, { token: accessToken }),
    apiRequest<Member[]>(`/organizations/${organizationId}/members`, { token: accessToken }),
  ]);

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <p className="text-sm font-medium text-primary">{activeMembership.organization_name}</p>
        <h1 className="text-3xl font-semibold tracking-tight">Organização</h1>
        <p className="max-w-2xl text-muted-foreground">
          Dados do espaço, membros e papéis. O isolamento por organização é aplicado no banco e na
          API.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Building2 aria-hidden="true" className="size-5 text-primary" />
              Dados da organização
            </CardTitle>
            <CardDescription>
              {isAdmin
                ? "Administradores podem alterar o nome."
                : "Somente administradores podem alterar estes dados."}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {isAdmin ? (
              <OrganizationForm organizationId={organization.id} defaultName={organization.name} />
            ) : (
              <dl className="space-y-3 text-sm">
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted-foreground">Nome</dt>
                  <dd className="font-medium">{organization.name}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted-foreground">Identificador</dt>
                  <dd className="font-mono text-xs">{organization.slug}</dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-muted-foreground">Status</dt>
                  <dd>
                    <Badge variant="secondary">{organization.status}</Badge>
                  </dd>
                </div>
              </dl>
            )}

            <div className="rounded-md border border-dashed p-3 text-xs text-muted-foreground">
              <p className="flex items-start gap-2">
                <ShieldCheck aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />O
                proprietário não pode ser removido nem rebaixado. A troca de propriedade fica para
                uma sprint futura.
              </p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Users aria-hidden="true" className="size-5 text-primary" />
              Membros
            </CardTitle>
            <CardDescription>
              {members.length} pessoa(s) com acesso a esta organização.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {members.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nenhum membro ativo.</p>
            ) : (
              <ul className="divide-y">
                {members.map((member) => (
                  <li
                    key={member.user_id}
                    className="flex flex-col gap-3 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2 font-medium">
                        <span className="truncate">
                          {member.full_name ?? member.email.split("@")[0]}
                        </span>
                        {member.user_id === me.user?.id ? (
                          <Badge variant="outline">Você</Badge>
                        ) : null}
                        {member.status !== "active" ? (
                          <Badge variant="destructive">{member.status}</Badge>
                        ) : null}
                      </div>
                      <p className="truncate text-xs text-muted-foreground">{member.email}</p>
                      <p className="text-xs text-muted-foreground">
                        CRP: {formatCrp(member.crp_number, member.crp_uf)}
                      </p>
                    </div>

                    <div className="flex flex-col items-start gap-2 sm:items-end">
                      <Badge variant="secondary">{roleLabel(member.role)}</Badge>
                      {isAdmin ? (
                        <MemberActions
                          organizationId={organizationId}
                          member={member}
                          currentUserId={me.user?.id ?? ""}
                        />
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      {!isAdmin ? (
        <Alert tone="info">
          Você pode consultar a equipe, mas apenas administradores alteram papéis e removem membros.
        </Alert>
      ) : null}
    </div>
  );
}
