import type { DocumentSections } from "@/lib/api/types";

export const CONSENT_VERSION = "2026-12-05";

export const DOCUMENT_SECTION_FIELDS = [
  {
    key: "motivo",
    label: "Motivo/objetivo",
    stepLabel: "Motivo",
    hint: "Descreva o motivo do encaminhamento e o objetivo da avaliação.",
  },
  {
    key: "procedimentos",
    label: "Procedimentos e instrumentos",
    stepLabel: "Procedimentos",
    hint: "Registre entrevistas, sessões e instrumentos utilizados.",
  },
  {
    key: "resultados",
    label: "Resultados",
    stepLabel: "Resultados",
    hint: "Transcreva os resultados corrigidos, sem interpretações.",
  },
  {
    key: "interpretacao",
    label: "Interpretação",
    stepLabel: "Interpretação",
    hint: "Registre sua leitura clínica autoral sobre os resultados.",
  },
  {
    key: "conclusao",
    label: "Conclusão e considerações",
    stepLabel: "Conclusão",
    hint: "Sintetize as considerações finais do profissional.",
  },
  {
    key: "referencias",
    label: "Referências (opcional)",
    stepLabel: "Referências",
    hint: "Liste referências bibliográficas ou técnicas, se houver.",
  },
] as const;

export const EMPTY_DOCUMENT_SECTIONS: DocumentSections = {
  motivo: "",
  procedimentos: "",
  resultados: "",
  interpretacao: "",
  conclusao: "",
  referencias: "",
};

const DOCUMENT_TYPE_LABELS: Record<string, string> = {
  laudo: "Laudo",
  relatorio: "Relatório",
  parecer: "Parecer",
  atestado: "Atestado",
  declaracao: "Declaração",
};

const DOCUMENT_STATUS_LABELS: Record<string, string> = {
  draft: "Rascunho",
  in_review: "Em revisão",
  approved: "Aprovado",
  signed: "Assinado",
  delivered: "Entregue",
};

export function documentTypeLabel(documentType: string): string {
  return DOCUMENT_TYPE_LABELS[documentType] ?? "Documento";
}

export function documentStatusLabel(status: string): string {
  return DOCUMENT_STATUS_LABELS[status] ?? status;
}

export function caseStatusLabel(status: string): string {
  return status === "open" ? "Aberto" : status === "closed" ? "Fechado" : status;
}
