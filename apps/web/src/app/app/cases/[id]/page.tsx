import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, FilePlus2, FileText } from "lucide-react";

import { CaseStatusActions } from "@/components/app/case-status-actions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ApiError, apiRequest } from "@/lib/api/client";
import type { ClinicalCase, ClinicalDocumentSummary } from "@/lib/api/types";
import { getAppContext } from "@/lib/auth/context";
import { caseStatusLabel, documentStatusLabel, documentTypeLabel } from "@/lib/clinical";
import { formatDate } from "@/lib/format";

// Página autenticada: depende de sessão e API por requisição.
export const instant = false;

export const metadata: Metadata = {
  title: "Caso",
};

export default async function CaseDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { activeMembership, accessToken } = await getAppContext();

  if (!activeMembership) {
    notFound();
  }

  let clinicalCase: ClinicalCase;
  let documents: ClinicalDocumentSummary[];
  try {
    [clinicalCase, documents] = await Promise.all([
      apiRequest<ClinicalCase>(`/organizations/${activeMembership.organization_id}/cases/${id}`, {
        token: accessToken,
      }),
      apiRequest<ClinicalDocumentSummary[]>(
        `/organizations/${activeMembership.organization_id}/documents?case_id=${id}`,
        { token: accessToken },
      ),
    ]);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      notFound();
    }
    throw error;
  }

  const isOpen = clinicalCase.status === "open";

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Button asChild variant="ghost" size="sm" className="-ml-2">
          <Link href={`/app/patients/${clinicalCase.patient_id}`}>
            <ArrowLeft aria-hidden="true" />
            {clinicalCase.patient_name}
          </Link>
        </Button>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">{clinicalCase.title}</h1>
          <Badge variant={isOpen ? "secondary" : "outline"}>
            {caseStatusLabel(clinicalCase.status)}
          </Badge>
        </div>
        <p className="text-sm text-muted-foreground">
          Aberto em {formatDate(clinicalCase.opened_at)}
          {clinicalCase.closed_at ? ` · Fechado em ${formatDate(clinicalCase.closed_at)}` : ""}
        </p>
      </div>

      <Card>
        <CardHeader className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <CardTitle>Documentos do caso</CardTitle>
            <CardDescription>
              Laudos demonstrativos gerados a partir de templates versionados.
            </CardDescription>
          </div>
          {isOpen ? (
            <Button asChild>
              <Link href={`/app/documents/new?case_id=${clinicalCase.id}`}>
                <FilePlus2 aria-hidden="true" />
                Criar laudo
              </Link>
            </Button>
          ) : (
            <Button disabled title="Reabra o caso para criar documentos">
              <FilePlus2 aria-hidden="true" />
              Criar laudo
            </Button>
          )}
        </CardHeader>
        <CardContent className="space-y-4">
          {!isOpen ? (
            <p className="rounded-md border border-amber-600/30 bg-amber-50 px-3 py-2 text-sm text-amber-900">
              Caso fechado: criação e exportação de documentos ficam bloqueadas até a reabertura.
            </p>
          ) : null}

          {documents.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-6 text-center text-sm text-muted-foreground">
              <FileText aria-hidden="true" className="size-8" />
              <p>Nenhum documento criado neste caso.</p>
            </div>
          ) : (
            <ul className="space-y-2">
              {documents.map((document) => (
                <li
                  key={document.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-md border px-3 py-2"
                >
                  <div className="space-y-0.5">
                    <Link
                      href={`/app/documents/${document.id}`}
                      className="font-medium hover:underline"
                    >
                      {document.title}
                    </Link>
                    <p className="text-xs text-muted-foreground">
                      {document.reference_code} · {documentTypeLabel(document.document_type)} · v
                      {document.current_version_no}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline">{documentStatusLabel(document.status)}</Badge>
                    <Button asChild variant="ghost" size="sm">
                      <Link href={`/app/documents/${document.id}`}>Abrir</Link>
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Estado do caso</CardTitle>
          <CardDescription>
            Fechar bloqueia novos documentos; reabrir mantém todo o histórico.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <CaseStatusActions
            organizationId={activeMembership.organization_id}
            caseId={clinicalCase.id}
            status={clinicalCase.status}
          />
        </CardContent>
      </Card>
    </div>
  );
}
