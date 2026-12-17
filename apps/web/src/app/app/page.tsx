import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Building2,
  CalendarClock,
  CheckCircle2,
  Mail,
  ShieldAlert,
} from "lucide-react";

import { AcceptInviteButton } from "@/components/app/accept-invite-button";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getAppContext } from "@/lib/auth/context";
import { firstName, formatDate, roleLabel } from "@/lib/format";
import { formatCrp } from "@/lib/validation/crp";

// Página autenticada: depende de sessão e API por requisição.
export const instant = false;

export const metadata: Metadata = {
  title: "Visão geral",
};

export default async function AppOverviewPage() {
  const { me, activeMembership } = await getAppContext();
  const user = me.user;
  const greeting = firstName(user?.full_name);

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <p className="text-sm font-medium text-primary">
          {activeMembership ? activeMembership.organization_name : "Primeiros passos"}
        </p>
        <h1 className="text-3xl font-semibold tracking-tight">
          {greeting ? `Olá, ${greeting}.` : "Bem-vindo(a) ao Psique AI."}
        </h1>
        <p className="max-w-2xl text-muted-foreground">
          {activeMembership
            ? "Seu espaço está configurado. Os módulos clínicos serão liberados nas próximas sprints."
            : "Sua conta está pronta. Aceite um convite para entrar em uma organização ou crie a sua."}
        </p>
      </div>

      {me.pending_invites.length > 0 ? (
        <Card className="border-primary/30">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Mail aria-hidden="true" className="size-5 text-primary" />
              Convites pendentes
            </CardTitle>
            <CardDescription>
              Você foi convidado(a) para participar de uma organização. Aceite para liberar o
              acesso.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {me.pending_invites.map((invite) => (
              <div
                key={invite.id}
                className="flex flex-col gap-3 rounded-lg border bg-background p-4 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="space-y-1">
                  <p className="font-medium">{invite.organization_name}</p>
                  <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                    <span>Papel: {roleLabel(invite.role)}</span>
                    <span className="inline-flex items-center gap-1">
                      <CalendarClock aria-hidden="true" className="size-3.5" />
                      Expira em {formatDate(invite.expires_at)}
                    </span>
                  </p>
                </div>
                <AcceptInviteButton
                  inviteId={invite.id}
                  organizationName={invite.organization_name}
                />
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}

      {activeMembership ? (
        <div className="grid gap-4 md:grid-cols-3">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Building2 aria-hidden="true" className="size-4 text-primary" />
                Organização
              </CardTitle>
              <CardDescription>{activeMembership.organization_name}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">Seu papel</span>
                <Badge variant="secondary">{roleLabel(activeMembership.role)}</Badge>
              </div>
              <p className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">Identificador</span>
                <span className="font-mono text-xs">{activeMembership.organization_slug}</span>
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <CheckCircle2 aria-hidden="true" className="size-4 text-primary" />
                Registro profissional
              </CardTitle>
              <CardDescription>CRP vinculado ao seu perfil</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <p className="flex items-center justify-between gap-2">
                <span className="text-muted-foreground">CRP</span>
                <span>{formatCrp(user?.crp_number ?? null, user?.crp_uf ?? null)}</span>
              </p>
              {!user?.has_crp ? (
                <p className="flex items-start gap-2 rounded-md bg-muted p-2 text-xs text-muted-foreground">
                  <ShieldAlert aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />O CRP será
                  exigido para emitir documentos clínicos.
                </p>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Próximas entregas</CardTitle>
              <CardDescription>Depois da identidade e tenancy</CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2 text-sm text-muted-foreground">
                <li>Pacientes e consentimentos</li>
                <li>Casos e resultados corrigidos</li>
                <li>Documentos determinísticos e assinatura</li>
              </ul>
            </CardContent>
          </Card>
        </div>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Você ainda não tem uma organização ativa</CardTitle>
            <CardDescription>
              Se você acabou de se cadastrar, crie sua organização. Se recebeu um convite, ele
              aparece acima.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild>
              <Link href="/onboarding">
                Criar minha organização
                <ArrowRight aria-hidden="true" />
              </Link>
            </Button>
          </CardContent>
        </Card>
      )}

      <div className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
        <strong className="font-medium text-foreground">Escopo do Sprint 1.</strong> Identidade,
        organização, papéis, convites, CRP e isolamento por tenant. Nenhum dado clínico é usado
        nesta fase.
      </div>
    </div>
  );
}
