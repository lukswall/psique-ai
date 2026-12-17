"use client";

import { useRouter } from "next/navigation";

import { DocumentWizard, type DocumentWizardValues } from "@/components/app/document-wizard";
import { apiFromBrowser } from "@/lib/api/browser";
import type { ClinicalDocument } from "@/lib/api/types";

interface DocumentEditFormProps {
  organizationId: string;
  document: ClinicalDocument;
}

export function DocumentEditForm({ organizationId, document }: DocumentEditFormProps) {
  const router = useRouter();
  const content = document.current_version.content;

  async function handleSubmit(values: DocumentWizardValues) {
    await apiFromBrowser<ClinicalDocument>(
      `/organizations/${organizationId}/documents/${document.id}`,
      {
        method: "PATCH",
        body: {
          title: values.title || null,
          content: {
            sections: values.sections,
            place: values.place,
            date: values.date,
          },
        },
      },
    );
    router.refresh();
  }

  return (
    <DocumentWizard
      mode="edit"
      patientName={document.patient_name}
      initialTitle={document.title}
      initialPlace={content.place}
      initialDate={content.date}
      initialSections={content.sections}
      submitLabel="Salvar nova versão"
      pendingLabel="Salvando nova versão..."
      genericErrorMessage="Não foi possível salvar a nova versão. Tente novamente."
      successMessage="Nova versão salva. O documento anterior permanece preservado no histórico."
      onSubmit={handleSubmit}
    />
  );
}
