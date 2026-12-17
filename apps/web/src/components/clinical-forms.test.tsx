import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";

import { CaseForm } from "@/components/app/case-form";
import { CaseStatusActions } from "@/components/app/case-status-actions";
import { ConsentActions } from "@/components/app/consent-actions";
import { DocumentEditForm } from "@/components/app/document-edit-form";
import { DocumentForm } from "@/components/app/document-form";
import { ExportButtons } from "@/components/app/export-buttons";
import { PatientForm } from "@/components/app/patient-form";
import { ApiError } from "@/lib/api/client";
import type {
  ClinicalCase,
  ClinicalDocument,
  Consent,
  DocumentTemplate,
  Patient,
} from "@/lib/api/types";

const mocks = vi.hoisted(() => ({
  router: { push: vi.fn(), replace: vi.fn(), refresh: vi.fn() },
  apiFromBrowser: vi.fn(),
  downloadFromBrowser: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => mocks.router,
}));

vi.mock("@/lib/api/browser", () => ({
  apiFromBrowser: mocks.apiFromBrowser,
}));

vi.mock("@/lib/api/download", () => ({
  downloadFromBrowser: mocks.downloadFromBrowser,
}));

const patient: Patient = {
  id: "patient-1",
  full_name: "Paciente Sintético Alfa",
  birth_date: "1990-01-01",
  email: "paciente@example.com",
  phone: null,
  status: "active",
  created_at: "2026-12-05T12:00:00Z",
  active_consent: null,
};

const consent: Consent = {
  id: "consent-1",
  type: "document_generation",
  version: "2026-12-05",
  granted_at: "2026-12-05T12:00:00Z",
  revoked_at: null,
};

const clinicalCase: ClinicalCase = {
  id: "case-1",
  patient_id: patient.id,
  patient_name: patient.full_name,
  title: "Avaliação neuropsicológica",
  status: "open",
  opened_at: "2026-12-05T12:00:00Z",
  closed_at: null,
  created_at: "2026-12-05T12:00:00Z",
  document_count: 0,
};

const template: DocumentTemplate = {
  id: "template-1",
  code: "laudo_neuropsicologico_adulto_v1",
  name: "Laudo neuropsicológico adulto (demonstrativo)",
  document_type: "laudo",
  version: 1,
  is_system: true,
};

const document: ClinicalDocument = {
  id: "doc-1",
  case_id: clinicalCase.id,
  case_title: clinicalCase.title,
  patient_name: patient.full_name,
  template_code: template.code,
  reference_code: "LAU-DOC1",
  title: "Laudo — Paciente Sintético Alfa",
  document_type: "laudo",
  status: "draft",
  current_version_no: 1,
  created_at: "2026-12-05T12:00:00Z",
  updated_at: "2026-12-05T12:00:00Z",
  current_version: {
    version_no: 1,
    content: {
      patient: { full_name: patient.full_name, birth_date: patient.birth_date },
      professional: { full_name: "Ana Souza", crp: "12345/SP" },
      sections: {
        motivo: "Motivo sintético.",
        procedimentos: "Procedimentos sintéticos.",
        resultados: "Resultados sintéticos.",
        interpretacao: "Interpretação sintética.",
        conclusao: "Conclusão sintética.",
        referencias: "",
      },
      place: "São Paulo",
      date: "2026-12-05",
    },
    content_hash: "a".repeat(64),
    created_at: "2026-12-05T12:00:00Z",
  },
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(window, "confirm").mockReturnValue(true);
});

describe("PatientForm", () => {
  it("valida campos antes de chamar a API", async () => {
    const user = userEvent.setup();
    render(<PatientForm organizationId="org-1" />);

    await user.click(screen.getByRole("button", { name: "Cadastrar paciente" }));

    expect(screen.getByText("Informe o nome completo do paciente.")).toBeInTheDocument();
    expect(screen.getByText("Informe a data de nascimento.")).toBeInTheDocument();
    expect(mocks.apiFromBrowser).not.toHaveBeenCalled();
  });

  it("cadastra e navega para o paciente", async () => {
    mocks.apiFromBrowser.mockResolvedValue(patient);
    const user = userEvent.setup();
    render(<PatientForm organizationId="org-1" />);

    await user.type(screen.getByLabelText("Nome completo"), "Paciente Sintético Alfa");
    await user.type(screen.getByLabelText("Data de nascimento"), "1990-01-01");
    await user.type(screen.getByLabelText("E-mail (opcional)"), "paciente@example.com");
    await user.click(screen.getByRole("button", { name: "Cadastrar paciente" }));

    await waitFor(() => {
      expect(mocks.router.push).toHaveBeenCalledWith("/app/patients/patient-1");
    });
    expect(mocks.apiFromBrowser).toHaveBeenCalledWith("/organizations/org-1/patients", {
      method: "POST",
      body: {
        full_name: "Paciente Sintético Alfa",
        birth_date: "1990-01-01",
        email: "paciente@example.com",
        phone: null,
      },
    });
  });

  it("mostra mensagem de validação da API", async () => {
    mocks.apiFromBrowser.mockRejectedValue(
      new ApiError(422, "validation_error", "Dados inválidos.", [
        { field: "email", message: "E-mail inválido." },
      ]),
    );
    const user = userEvent.setup();
    render(<PatientForm organizationId="org-1" />);

    await user.type(screen.getByLabelText("Nome completo"), "Paciente Sintético Alfa");
    await user.type(screen.getByLabelText("Data de nascimento"), "1990-01-01");
    await user.click(screen.getByRole("button", { name: "Cadastrar paciente" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("E-mail inválido.");
  });

  it("mostra mensagem genérica em falha inesperada", async () => {
    mocks.apiFromBrowser.mockRejectedValue(new Error("boom"));
    const user = userEvent.setup();
    render(<PatientForm organizationId="org-1" />);

    await user.type(screen.getByLabelText("Nome completo"), "Paciente Sintético Alfa");
    await user.type(screen.getByLabelText("Data de nascimento"), "1990-01-01");
    await user.click(screen.getByRole("button", { name: "Cadastrar paciente" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Não foi possível cadastrar o paciente. Tente novamente.",
    );
  });
});

describe("ConsentActions", () => {
  it("registra consentimento quando não há ativo", async () => {
    mocks.apiFromBrowser.mockResolvedValue(consent);
    const user = userEvent.setup();
    render(<ConsentActions organizationId="org-1" patientId="patient-1" consent={null} />);

    await user.click(screen.getByRole("button", { name: "Registrar consentimento" }));

    expect(mocks.apiFromBrowser).toHaveBeenCalledWith(
      "/organizations/org-1/patients/patient-1/consents",
      { method: "POST", body: { version: "2026-12-05" } },
    );
    expect(mocks.router.refresh).toHaveBeenCalled();
  });

  it("revoga consentimento apenas após confirmação", async () => {
    const user = userEvent.setup();
    render(<ConsentActions organizationId="org-1" patientId="patient-1" consent={consent} />);

    expect(screen.getByText("Consentimento ativo para geração de documentos")).toBeInTheDocument();

    vi.mocked(window.confirm).mockReturnValueOnce(false);
    await user.click(screen.getByRole("button", { name: "Revogar consentimento" }));
    expect(mocks.apiFromBrowser).not.toHaveBeenCalled();

    mocks.apiFromBrowser.mockResolvedValue({ ...consent, revoked_at: "2026-12-05T13:00:00Z" });
    await user.click(screen.getByRole("button", { name: "Revogar consentimento" }));

    await waitFor(() => {
      expect(mocks.apiFromBrowser).toHaveBeenCalledWith(
        "/organizations/org-1/patients/patient-1/consents/consent-1/revoke",
        { method: "POST" },
      );
    });
  });

  it("mostra erro ao falhar a revogação", async () => {
    mocks.apiFromBrowser.mockRejectedValue(new ApiError(409, "conflict", "Já revogado."));
    const user = userEvent.setup();
    render(<ConsentActions organizationId="org-1" patientId="patient-1" consent={consent} />);

    await user.click(screen.getByRole("button", { name: "Revogar consentimento" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Já revogado.");
  });
});

describe("CaseForm e CaseStatusActions", () => {
  it("abre caso e navega", async () => {
    mocks.apiFromBrowser.mockResolvedValue(clinicalCase);
    const user = userEvent.setup();
    render(<CaseForm organizationId="org-1" patientId="patient-1" />);

    await user.type(screen.getByLabelText("Título do caso"), "Avaliação inicial");
    await user.click(screen.getByRole("button", { name: "Abrir caso" }));

    await waitFor(() => {
      expect(mocks.router.push).toHaveBeenCalledWith("/app/cases/case-1");
    });
    expect(mocks.apiFromBrowser).toHaveBeenCalledWith("/organizations/org-1/cases", {
      method: "POST",
      body: { patient_id: "patient-1", title: "Avaliação inicial" },
    });
  });

  it("valida título do caso", async () => {
    const user = userEvent.setup();
    render(<CaseForm organizationId="org-1" patientId="patient-1" />);

    await user.click(screen.getByRole("button", { name: "Abrir caso" }));

    expect(screen.getByText("Informe um título para o caso.")).toBeInTheDocument();
  });

  it("fecha e reabre o caso", async () => {
    mocks.apiFromBrowser.mockResolvedValue(clinicalCase);
    const user = userEvent.setup();
    const { rerender } = render(
      <CaseStatusActions organizationId="org-1" caseId="case-1" status="open" />,
    );

    await user.click(screen.getByRole("button", { name: "Fechar caso" }));
    expect(mocks.apiFromBrowser).toHaveBeenCalledWith("/organizations/org-1/cases/case-1/close", {
      method: "POST",
    });

    rerender(<CaseStatusActions organizationId="org-1" caseId="case-1" status="closed" />);
    await user.click(screen.getByRole("button", { name: "Reabrir caso" }));
    expect(mocks.apiFromBrowser).toHaveBeenCalledWith("/organizations/org-1/cases/case-1/reopen", {
      method: "POST",
    });
  });

  it("não fecha o caso sem confirmação", async () => {
    const user = userEvent.setup();
    render(<CaseStatusActions organizationId="org-1" caseId="case-1" status="open" />);

    vi.mocked(window.confirm).mockReturnValueOnce(false);
    await user.click(screen.getByRole("button", { name: "Fechar caso" }));
    expect(mocks.apiFromBrowser).not.toHaveBeenCalled();
  });
});

type User = ReturnType<typeof userEvent.setup>;

const FILLED_SECTIONS = [
  ["Motivo/objetivo", "Motivo sintético."],
  ["Procedimentos e instrumentos", "Procedimentos sintéticos."],
  ["Resultados", "Resultados sintéticos."],
  ["Interpretação", "Interpretação sintética."],
  ["Conclusão e considerações", "Conclusão sintética."],
] as const;

async function fillSectionsAndAdvance(user: User) {
  for (const [label, value] of FILLED_SECTIONS) {
    await user.type(screen.getByLabelText(label), value);
    await user.click(screen.getByRole("button", { name: "Avançar" }));
  }
  await user.click(screen.getByRole("button", { name: "Revisar laudo" }));
}

async function completeCreateWizard(user: User) {
  await user.click(screen.getByRole("button", { name: "Avançar" }));
  await fillSectionsAndAdvance(user);
  await user.type(screen.getByLabelText("Local"), "São Paulo");
  await user.type(screen.getByLabelText("Data do documento"), "2026-12-05");
}

function renderDocumentForm(templates = [template]) {
  return render(
    <DocumentForm
      organizationId="org-1"
      caseId="case-1"
      patientName={patient.full_name}
      templates={templates}
    />,
  );
}

describe("DocumentForm", () => {
  it("valida o modelo antes de avançar", async () => {
    const user = userEvent.setup();
    renderDocumentForm([]);

    await user.click(screen.getByRole("button", { name: "Avançar" }));

    expect(screen.getByText("Selecione um modelo de documento.")).toBeInTheDocument();
    expect(
      screen.getByText("Revise os campos destacados desta etapa para continuar."),
    ).toBeInTheDocument();
    expect(mocks.apiFromBrowser).not.toHaveBeenCalled();
  });

  it("valida o título opcional quando preenchido", async () => {
    const user = userEvent.setup();
    renderDocumentForm();

    await user.type(screen.getByLabelText("Título (opcional)"), "A");
    await user.click(screen.getByRole("button", { name: "Avançar" }));

    expect(screen.getByText("O título deve ter pelo menos 2 caracteres.")).toBeInTheDocument();
    expect(screen.queryByLabelText("Motivo/objetivo")).not.toBeInTheDocument();
  });

  it("preenche, avança e volta preservando o conteúdo", async () => {
    const user = userEvent.setup();
    renderDocumentForm();

    await user.click(screen.getByRole("button", { name: "Avançar" }));
    await user.type(screen.getByLabelText("Motivo/objetivo"), "Motivo sintético.");
    await user.click(screen.getByRole("button", { name: "Avançar" }));

    expect(screen.getByLabelText("Procedimentos e instrumentos")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Voltar" }));
    expect(screen.getByLabelText("Motivo/objetivo")).toHaveValue("Motivo sintético.");

    await user.click(screen.getByRole("button", { name: "Identificação" }));
    expect(screen.getByLabelText("Modelo demonstrativo")).toBeInTheDocument();
  });

  it("impede avançar com uma seção obrigatória vazia", async () => {
    const user = userEvent.setup();
    renderDocumentForm();

    await user.click(screen.getByRole("button", { name: "Avançar" }));
    await user.click(screen.getByRole("button", { name: "Avançar" }));

    expect(screen.getByText("Preencha a seção Motivo/objetivo.")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Motivo/objetivo" })).toBeInTheDocument();
  });

  it("exige local e data na revisão", async () => {
    const user = userEvent.setup();
    renderDocumentForm();

    await user.click(screen.getByRole("button", { name: "Avançar" }));
    await fillSectionsAndAdvance(user);
    await user.click(screen.getByRole("button", { name: "Criar rascunho do laudo" }));

    expect(screen.getByText("Informe o local do documento.")).toBeInTheDocument();
    expect(screen.getByText("Informe a data do documento.")).toBeInTheDocument();
    expect(mocks.apiFromBrowser).not.toHaveBeenCalled();
  });

  it("revisa uma seção antes de concluir", async () => {
    const user = userEvent.setup();
    renderDocumentForm();

    await completeCreateWizard(user);
    expect(screen.getByRole("heading", { name: "Revisão e fechamento" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Editar Motivo/objetivo" }));
    expect(screen.getByLabelText("Motivo/objetivo")).toHaveValue("Motivo sintético.");

    await user.click(screen.getByRole("button", { name: "Revisão" }));
    expect(screen.getByRole("heading", { name: "Revisão e fechamento" })).toBeInTheDocument();
  });

  it("cria o documento e navega para a pré-visualização", async () => {
    mocks.apiFromBrowser.mockResolvedValue(document);
    const user = userEvent.setup();
    renderDocumentForm();

    await completeCreateWizard(user);
    await user.click(screen.getByRole("button", { name: "Criar rascunho do laudo" }));

    await waitFor(() => {
      expect(mocks.router.push).toHaveBeenCalledWith("/app/documents/doc-1");
    });
    expect(mocks.apiFromBrowser).toHaveBeenCalledWith("/organizations/org-1/documents", {
      method: "POST",
      body: expect.objectContaining({
        case_id: "case-1",
        template_id: "template-1",
        content: expect.objectContaining({
          place: "São Paulo",
          date: "2026-12-05",
          sections: expect.objectContaining({ motivo: "Motivo sintético." }),
        }),
      }),
    });
  });

  it("mostra erro da API ao criar", async () => {
    mocks.apiFromBrowser.mockRejectedValue(
      new ApiError(409, "consent_required", "Consentimento obrigatório."),
    );
    const user = userEvent.setup();
    renderDocumentForm();

    await completeCreateWizard(user);
    await user.click(screen.getByRole("button", { name: "Criar rascunho do laudo" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Consentimento obrigatório.");
  });

  it("não tem violações críticas de acessibilidade", async () => {
    const user = userEvent.setup();
    const { container } = renderDocumentForm();

    expect(await axe(container)).toHaveNoViolations();

    await user.click(screen.getByRole("button", { name: "Avançar" }));
    await fillSectionsAndAdvance(user);
    expect(await axe(container)).toHaveNoViolations();
  });
});

describe("DocumentEditForm", () => {
  it("abre preenchido e salva nova versão", async () => {
    mocks.apiFromBrowser.mockResolvedValue(document);
    const user = userEvent.setup();
    render(<DocumentEditForm organizationId="org-1" document={document} />);

    expect(screen.getByLabelText("Título (opcional)")).toHaveValue(document.title);

    await user.click(screen.getByRole("button", { name: "Motivo" }));
    const motivo = screen.getByLabelText("Motivo/objetivo");
    expect(motivo).toHaveValue("Motivo sintético.");

    await user.clear(motivo);
    await user.type(motivo, "Motivo revisado.");
    await user.click(screen.getByRole("button", { name: "Revisão" }));

    expect(screen.getByLabelText("Local")).toHaveValue("São Paulo");
    expect(screen.getByLabelText("Data do documento")).toHaveValue("2026-12-05");

    await user.click(screen.getByRole("button", { name: "Salvar nova versão" }));

    expect(await screen.findByText(/Nova versão salva/)).toBeInTheDocument();
    expect(mocks.apiFromBrowser).toHaveBeenCalledWith("/organizations/org-1/documents/doc-1", {
      method: "PATCH",
      body: expect.objectContaining({
        title: document.title,
        content: expect.objectContaining({
          place: "São Paulo",
          date: "2026-12-05",
          sections: expect.objectContaining({ motivo: "Motivo revisado." }),
        }),
      }),
    });
  });

  it("mostra erro da API ao salvar", async () => {
    mocks.apiFromBrowser.mockRejectedValue(
      new ApiError(409, "case_closed", "O caso precisa estar aberto."),
    );
    const user = userEvent.setup();
    render(<DocumentEditForm organizationId="org-1" document={document} />);

    await user.click(screen.getByRole("button", { name: "Revisão" }));
    await user.click(screen.getByRole("button", { name: "Salvar nova versão" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("O caso precisa estar aberto.");
  });
});

describe("ExportButtons", () => {
  it("baixa DOCX e PDF", async () => {
    mocks.downloadFromBrowser.mockResolvedValue("arquivo");
    const user = userEvent.setup();
    render(<ExportButtons organizationId="org-1" documentId="doc-1" documentType="laudo" />);

    await user.click(screen.getByRole("button", { name: "Baixar DOCX" }));
    expect(mocks.downloadFromBrowser).toHaveBeenCalledWith(
      "/organizations/org-1/documents/doc-1/export?format=docx",
      "laudo-doc-1.docx",
    );

    await user.click(screen.getByRole("button", { name: "Baixar PDF" }));
    expect(mocks.downloadFromBrowser).toHaveBeenCalledWith(
      "/organizations/org-1/documents/doc-1/export?format=pdf",
      "laudo-doc-1.pdf",
    );
  });

  it("mostra erro da API", async () => {
    mocks.downloadFromBrowser.mockRejectedValue(
      new ApiError(503, "pdf_unavailable", "PDF indisponível neste ambiente."),
    );
    const user = userEvent.setup();
    render(<ExportButtons organizationId="org-1" documentId="doc-1" documentType="laudo" />);

    await user.click(screen.getByRole("button", { name: "Baixar PDF" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("PDF indisponível neste ambiente.");
  });

  it("mostra erro genérico", async () => {
    mocks.downloadFromBrowser.mockRejectedValue(new Error("Falha de rede."));
    const user = userEvent.setup();
    render(<ExportButtons organizationId="org-1" documentId="doc-1" documentType="laudo" />);

    await user.click(screen.getByRole("button", { name: "Baixar DOCX" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Falha de rede.");
  });
});
