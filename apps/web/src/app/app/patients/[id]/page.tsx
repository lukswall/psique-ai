import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CalendarDays, FolderOpen, PlusCircle, ShieldCheck } from "lucide-react";

import { CaseForm } from "@/components/app/case-form";
import { ConsentActions } from "@/components/app/consent-actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ApiError, apiRequest } from "@/lib/api/client";
import type { ClinicalCase, Patient } from "@/lib/api/types";
import { getAppContext } from "@/lib/auth/context";
import { caseStatusLabel } from "@/lib/clinical";
import { formatDate, formatIsoDate } from "@/lib/format";

export const metadata: Metadata = {
  title: "Paciente",
};

export default async function PatientDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { activeMembership, accessToken } = await getAppContext();

  if (!activeMembership) {
    notFound();
  }

  let patient: Patient;
  let cases: ClinicalCase[];
  try {
    [patient, cases] = await Promise.all([
      apiRequest<Patient>(`/organizations/${activeMembership.organization_id}/patients/${id}`, {
        token: accessToken,
      }),
      apiRequest<ClinicalCase[]>(
        `/organizations/${activeMembership.organization_id}/cases?patient_id=${id}`,
        { token: accessToken },
      ),
    ]);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      notFound();
    }
    throw error;
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Button asChild variant="ghost" size="sm" className="-ml-2">
          <Link href="/app/patients">
            <ArrowLeft aria-hidden="true" />
            Pacientes
          </Link>
        </Button>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">{patient.full_name}</h1>
          <Badge variant="outline">{patient.status === "active" ? "Ativo" : patient.status}</Badge>
        </div>
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <CalendarDays aria-hidden="true" className="size-4" />
          Nascimento em {formatIsoDate(patient.birth_date)}
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
        <Card>
          <CardHeader>
            <CardTitle>Consentimento</CardTitle>
            <CardDescription>
              Necessário para criar e exportar documentos deste paciente.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ConsentActions
              organizationId={activeMembership.organization_id}
              patientId={patient.id}
              consent={patient.active_consent}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Contato</CardTitle>
            <CardDescription>Dados administrativos opcionais.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-1 text-sm">
            <p>
              <span className="text-muted-foreground">E-mail: </span>
              {patient.email ?? "não informado"}
            </p>
            <p>
              <span className="text-muted-foreground">Telefone: </span>
              {patient.phone ?? "não informado"}
            </p>
            <p>
              <span className="text-muted-foreground">Cadastrado em: </span>
              {formatDate(patient.created_at)}
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Casos</CardTitle>
          <CardDescription>Cada caso agrupa documentos clínicos do paciente.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {cases.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Nenhum caso aberto. Crie o primeiro caso para gerar um laudo demonstrativo.
            </p>
          ) : (
            <ul className="space-y-2">
              {cases.map((item) => (
                <li
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-md border px-3 py-2"
                >
                  <div className="space-y-0.5">
                    <Link href={`/app/cases/${item.id}`} className="font-medium hover:underline">
                      {item.title}
                    </Link>
                    <p className="text-xs text-muted-foreground">
                      Aberto em {formatDate(item.opened_at)} · {item.document_count} documento(s)
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={item.status === "open" ? "secondary" : "outline"}>
                      {caseStatusLabel(item.status)}
                    </Badge>
                    <Button asChild variant="ghost" size="sm">
                      <Link href={`/app/cases/${item.id}`}>
                        <FolderOpen aria-hidden="true" />
                        Abrir
                      </Link>
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}

          <div className="rounded-md border bg-muted/30 p-4">
            <div className="mb-3 flex items-center gap-2">
              <PlusCircle aria-hidden="true" className="size-4 text-primary" />
              <p className="font-medium">Novo caso</p>
            </div>
            <CaseForm organizationId={activeMembership.organization_id} patientId={patient.id} />
          </div>

          {patient.active_consent ? (
            <p className="flex items-center gap-2 text-xs text-muted-foreground">
              <ShieldCheck aria-hidden="true" className="size-4 text-emerald-700" />
              Consentimento ativo: criação de laudo liberada nos casos abertos.
            </p>
          ) : (
            <p className="text-xs text-muted-foreground">
              Sem consentimento ativo, a criação de laudo fica bloqueada mesmo com caso aberto.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
