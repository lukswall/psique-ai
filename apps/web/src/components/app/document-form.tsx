"use client";

import { useRouter } from "next/navigation";

import { DocumentWizard, type DocumentWizardValues } from "@/components/app/document-wizard";
import { apiFromBrowser } from "@/lib/api/browser";
import type { ClinicalDocument, DocumentTemplate } from "@/lib/api/types";

interface DocumentFormProps {
  organizationId: string;
  caseId: string;
  patientName: string;
  templates: DocumentTemplate[];
}

export function DocumentForm({
  organizationId,
  caseId,
  patientName,
  templates,
}: DocumentFormProps) {
  const router = useRouter();

  async function handleSubmit(values: DocumentWizardValues) {
    const created = await apiFromBrowser<ClinicalDocument>(
      `/organizations/${organizationId}/documents`,
      {
        method: "POST",
        body: {
          case_id: caseId,
          template_id: values.templateId,
          title: values.title || null,
          content: {
            sections: values.sections,
            place: values.place,
            date: values.date,
          },
        },
      },
    );
    router.push(`/app/documents/${created.id}`);
    router.refresh();
  }

  return (
    <DocumentWizard
      mode="create"
      patientName={patientName}
      templates={templates}
      submitLabel="Criar rascunho do laudo"
      pendingLabel="Gerando rascunho..."
      genericErrorMessage="Não foi possível criar o documento. Tente novamente."
      onSubmit={handleSubmit}
    />
  );
}
