import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, FileWarning, Pencil } from "lucide-react";

import { DocumentEditForm } from "@/components/app/document-edit-form";
import { ExportButtons } from "@/components/app/export-buttons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ApiError, apiRequest } from "@/lib/api/client";
import type { ClinicalDocument } from "@/lib/api/types";
import { getAppContext } from "@/lib/auth/context";
import { DOCUMENT_SECTION_FIELDS, documentStatusLabel, documentTypeLabel } from "@/lib/clinical";
import { formatDate, formatIsoDate } from "@/lib/format";

export const metadata: Metadata = {
  title: "Documento",
};

export default async function DocumentDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { activeMembership, accessToken } = await getAppContext();

  if (!activeMembership) {
    notFound();
  }

  let document: ClinicalDocument;
  try {
    document = await apiRequest<ClinicalDocument>(
      `/organizations/${activeMembership.organization_id}/documents/${id}`,
      { token: accessToken },
    );
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      notFound();
    }
    throw error;
  }

  const content = document.current_version.content;
  const canEdit = document.status === "draft";

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Button asChild variant="ghost" size="sm" className="-ml-2">
          <Link href={`/app/cases/${document.case_id}`}>
            <ArrowLeft aria-hidden="true" />
            {document.case_title}
          </Link>
        </Button>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">{document.title}</h1>
          <Badge variant="outline">{documentStatusLabel(document.status)}</Badge>
        </div>
        <p className="text-sm text-muted-foreground">
          {document.reference_code} · versão {document.current_version.version_no} · hash{" "}
          {document.current_version.content_hash.slice(0, 12)}…
        </p>
      </div>

      <div className="rounded-md border-2 border-red-700 px-4 py-3 text-center text-sm font-semibold tracking-wide text-red-700">
        DOCUMENTO DEMONSTRATIVO — DADOS SINTÉTICOS — NÃO ASSINADO
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
        <Card>
          <CardHeader>
            <CardTitle>Pré-visualização</CardTitle>
            <CardDescription>
              Renderização em React das seções salvas nesta versão. Nenhum HTML é interpretado.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <article aria-label="Pré-visualização do documento" className="space-y-5 text-sm">
              <header className="space-y-1 border-b pb-3 text-center">
                <h2 className="text-base font-semibold uppercase tracking-wide">
                  {documentTypeLabel(document.document_type)} neuropsicológico
                </h2>
              </header>

              <section className="space-y-1">
                <p>
                  <strong>Paciente:</strong> {content.patient.full_name}
                </p>
                <p>
                  <strong>Data de nascimento:</strong> {formatIsoDate(content.patient.birth_date)}
                </p>
                <p>
                  <strong>Profissional:</strong> {content.professional.full_name} — CRP{" "}
                  {content.professional.crp}
                </p>
              </section>

              {DOCUMENT_SECTION_FIELDS.map((field) =>
                field.key === "referencias" && !content.sections[field.key] ? null : (
                  <section key={field.key} className="space-y-1">
                    <h3 className="font-semibold">{field.label}</h3>
                    <p className="whitespace-pre-wrap leading-relaxed">
                      {content.sections[field.key]}
                    </p>
                  </section>
                ),
              )}

              <p className="pt-4 text-right">
                {content.place}, {formatIsoDate(content.date)}.
              </p>

              <div className="space-y-1 pt-8 text-center">
                <div className="mx-auto mb-2 w-2/3 border-t" />
                <p className="font-medium">{content.professional.full_name}</p>
                <p>CRP {content.professional.crp}</p>
                <p className="text-xs text-red-700">Documento demonstrativo. Não assinado.</p>
              </div>
            </article>
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Download</CardTitle>
              <CardDescription>
                DOCX garantido neste ambiente; PDF depende da infraestrutura de renderização.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {canEdit ? (
                <ExportButtons
                  organizationId={activeMembership.organization_id}
                  documentId={document.id}
                  documentType={document.document_type}
                />
              ) : (
                <p className="text-sm text-muted-foreground">
                  Exportação disponível apenas para rascunhos nesta etapa.
                </p>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Metadados</CardTitle>
            </CardHeader>
            <CardContent className="space-y-1 text-sm">
              <p>
                <span className="text-muted-foreground">Template: </span>
                {document.template_code}
              </p>
              <p>
                <span className="text-muted-foreground">Criado em: </span>
                {formatDate(document.created_at)}
              </p>
              <p>
                <span className="text-muted-foreground">Atualizado em: </span>
                {formatDate(document.updated_at)}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <FileWarning aria-hidden="true" className="size-4 text-amber-700" />
                Limites desta versão
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm text-muted-foreground">
              <p>Sem IA, assinatura digital, aprovação formal ou entrega ao paciente.</p>
              <p>Arquivos são gerados sob demanda e não ficam armazenados nesta etapa.</p>
            </CardContent>
          </Card>
        </div>
      </div>

      {canEdit ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Pencil aria-hidden="true" className="size-4" />
              Editar e criar nova versão
            </CardTitle>
            <CardDescription>
              Ao salvar, uma nova versão imutável é criada. A versão atual permanece no histórico.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <details>
              <summary className="cursor-pointer text-sm font-medium text-primary">
                Abrir formulário de edição
              </summary>
              <div className="pt-4">
                <DocumentEditForm
                  organizationId={activeMembership.organization_id}
                  document={document}
                />
              </div>
            </details>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
