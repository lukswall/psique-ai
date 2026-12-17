import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ShieldAlert } from "lucide-react";

import { DocumentForm } from "@/components/app/document-form";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ApiError, apiRequest } from "@/lib/api/client";
import type { ClinicalCase, DocumentTemplate, Patient } from "@/lib/api/types";
import { getAppContext } from "@/lib/auth/context";

// Página autenticada: depende de sessão e API por requisição.
export const instant = false;

export const metadata: Metadata = {
  title: "Novo laudo",
};

export default async function NewDocumentPage({
  searchParams,
}: {
  searchParams: Promise<{ case_id?: string }>;
}) {
  const params = await searchParams;
  const caseId = params.case_id;
  const { activeMembership, accessToken } = await getAppContext();

  if (!activeMembership) {
    notFound();
  }

  if (!caseId) {
    return (
      <div className="mx-auto max-w-2xl space-y-4">
        <h1 className="text-2xl font-semibold tracking-tight">Novo laudo</h1>
        <Alert tone="error">
          Selecione um caso antes de criar o laudo.{" "}
          <Link href="/app/patients" className="underline">
            Ver pacientes
          </Link>
          .
        </Alert>
      </div>
    );
  }

  const organizationId = activeMembership.organization_id;
  let clinicalCase: ClinicalCase;
  try {
    clinicalCase = await apiRequest<ClinicalCase>(
      `/organizations/${organizationId}/cases/${caseId}`,
      { token: accessToken },
    );
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      notFound();
    }
    throw error;
  }

  const [patient, templates] = await Promise.all([
    apiRequest<Patient>(`/organizations/${organizationId}/patients/${clinicalCase.patient_id}`, {
      token: accessToken,
    }),
    apiRequest<DocumentTemplate[]>(`/organizations/${organizationId}/document-templates`, {
      token: accessToken,
    }),
  ]);

  const blockedReason = !patient.active_consent
    ? "O paciente não possui consentimento ativo para geração de documentos."
    : clinicalCase.status !== "open"
      ? "O caso está fechado. Reabra o caso para criar um novo laudo."
      : templates.length === 0
        ? "Nenhum template ativo está disponível para esta organização."
        : null;

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Button asChild variant="ghost" size="sm" className="-ml-2">
          <Link href={`/app/cases/${clinicalCase.id}`}>
            <ArrowLeft aria-hidden="true" />
            {clinicalCase.title}
          </Link>
        </Button>
        <h1 className="text-2xl font-semibold tracking-tight">Novo laudo demonstrativo</h1>
        <p className="text-sm text-muted-foreground">
          Paciente {patient.full_name}. O documento será criado como rascunho, sem assinatura,
          aprovação ou entrega.
        </p>
      </div>

      {blockedReason ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldAlert aria-hidden="true" className="size-5 text-amber-700" />
              Criação bloqueada
            </CardTitle>
            <CardDescription>{blockedReason}</CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild variant="outline">
              <Link href={`/app/patients/${patient.id}`}>Abrir paciente</Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>Etapas do laudo</CardTitle>
            <CardDescription>
              Preencha uma etapa por vez. O rascunho é criado ao final, como snapshot imutável por
              versão. A IA não escreve nem assina o documento.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <DocumentForm
              organizationId={organizationId}
              caseId={clinicalCase.id}
              patientName={patient.full_name}
              templates={templates}
            />
          </CardContent>
        </Card>
      )}
    </div>
  );
}
