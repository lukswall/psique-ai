import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, ClipboardCheck } from "lucide-react";

import { VinelandAssessmentForm } from "@/components/app/vineland-form";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { apiRequest } from "@/lib/api/client";
import type { Patient } from "@/lib/api/types";
import { getAppContext } from "@/lib/auth/context";
import { todayIso } from "@/lib/validation/clinical";

// Página autenticada: depende de sessão e API por requisição.
export const instant = false;

export const metadata: Metadata = {
  title: "Nova correção — Vineland-3",
};

export default async function NewVinelandAssessmentPage({
  searchParams,
}: {
  searchParams: Promise<{ patient_id?: string }>;
}) {
  const params = await searchParams;
  const { activeMembership, accessToken } = await getAppContext();

  if (!activeMembership) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Organização necessária</CardTitle>
          <CardDescription>
            Crie ou selecione uma organização para corrigir testes psicológicos.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const patients = await apiRequest<Patient[]>(
    `/organizations/${activeMembership.organization_id}/patients`,
    { token: accessToken },
  );

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Button asChild variant="ghost" size="sm" className="-ml-2">
          <Link href="/app/assessments">
            <ArrowLeft aria-hidden="true" />
            Correção de testes
          </Link>
        </Button>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">Nova correção — Vineland-3</h1>
          <span className="inline-flex items-center gap-1 rounded-full border bg-muted px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
            <ClipboardCheck aria-hidden="true" className="size-3.5" />
            Neuropsicologia
          </span>
        </div>
        <p className="max-w-3xl text-sm text-muted-foreground">
          A correção é vinculada ao paciente selecionado. As conversões padronizadas devem ser
          transcritas das tabelas normativas oficiais e conferidas pelo profissional.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Correção guiada</CardTitle>
          <CardDescription>
            Cinco etapas: identificação, escores brutos, conversões, complementares e revisão.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <VinelandAssessmentForm
            organizationId={activeMembership.organization_id}
            patients={patients}
            defaultPatientId={params.patient_id}
            today={todayIso()}
          />
        </CardContent>
      </Card>
    </div>
  );
}
