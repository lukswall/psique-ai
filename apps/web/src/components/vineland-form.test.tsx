import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { VinelandAssessmentForm } from "@/components/app/vineland-form";
import { ApiError } from "@/lib/api/client";
import type {
  AssessmentCreatePayload,
  Patient,
  VinelandAssessmentContentInput,
} from "@/lib/api/types";

const mocks = vi.hoisted(() => ({
  router: { push: vi.fn(), replace: vi.fn(), refresh: vi.fn() },
  apiFromBrowser: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => mocks.router,
}));

vi.mock("@/lib/api/browser", () => ({
  apiFromBrowser: mocks.apiFromBrowser,
}));

const patient: Patient = {
  id: "patient-1",
  full_name: "Paciente Sintético Alfa",
  birth_date: "2018-09-15",
  email: null,
  phone: null,
  status: "active",
  created_at: "2026-01-05T12:00:00Z",
  active_consent: null,
};

const SUBDOMAIN_LABELS = [
  "Comunicação receptiva",
  "Comunicação expressiva",
  "Comunicação escrita",
  "Vida diária pessoal",
  "Vida diária doméstica",
  "Vida diária na comunidade",
  "Socialização interpessoal",
  "Socialização — lazer",
  "Socialização — enfrentamento",
];

function vinelandContent(payload: AssessmentCreatePayload): VinelandAssessmentContentInput {
  if (payload.content.instrument_code !== "vineland3") {
    throw new Error("Payload não pertence ao Vineland-3.");
  }
  return payload.content;
}

function renderForm(patients: Patient[] = [patient]) {
  render(<VinelandAssessmentForm organizationId="org-1" patients={patients} today="2026-12-10" />);
}

async function completeIdentification(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText("Versão ou adaptação"), "Adaptação brasileira");
  await user.type(screen.getByLabelText("Respondente"), "Cuidadora sintética");
  await user.click(screen.getByRole("button", { name: "Avançar" }));
}

async function completeRawScores(user: ReturnType<typeof userEvent.setup>) {
  const rawInputs = screen.getAllByLabelText("Escore bruto");
  for (const [index, input] of rawInputs.entries()) {
    await user.type(input, String(10 + index));
  }
  await user.click(screen.getByRole("button", { name: "Avançar" }));
}

async function completeConversions(user: ReturnType<typeof userEvent.setup>) {
  for (const label of SUBDOMAIN_LABELS) {
    await user.type(screen.getByLabelText(label), "10");
  }
  for (const input of screen.getAllByLabelText("Escore padrão")) {
    await user.type(input, "90");
  }
  await user.click(screen.getByRole("button", { name: "Avançar" }));
}

describe("VinelandAssessmentForm", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.apiFromBrowser.mockResolvedValue({ id: "assessment-1" });
  });

  it("valida a identificação e exibe a idade na aplicação", async () => {
    const user = userEvent.setup();
    renderForm();

    expect(screen.getByText("Idade na aplicação: 8 anos e 2 meses.")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Avançar" }));

    expect(screen.getByText("Informe a versão ou adaptação do instrumento.")).toBeInTheDocument();
    expect(screen.getByText("Informe o respondente da aplicação.")).toBeInTheDocument();
    expect(screen.getByText("Identificação da aplicação")).toBeInTheDocument();
  });

  it("aplica base e teto na sequência de itens", async () => {
    const user = userEvent.setup();
    renderForm();
    await completeIdentification(user);

    const itemInput = screen.getAllByLabelText("Sequência de itens (0, 1 ou 2)")[0];
    await user.type(itemInput, "1 1 2 2 2 2 1 0 0 0 0");

    expect(
      screen.getByText(/Base: itens 3–6 · Teto: itens 8–11 · Bruto calculado:/),
    ).toBeInTheDocument();
    expect(screen.getAllByLabelText("Escore bruto")[0]).toHaveValue(13);
  });

  it("bloqueia sequência sem teto", async () => {
    const user = userEvent.setup();
    renderForm();
    await completeIdentification(user);

    await user.type(screen.getAllByLabelText("Sequência de itens (0, 1 ou 2)")[0], "2 2 2 2");
    await user.click(screen.getByRole("button", { name: "Avançar" }));

    expect(screen.getByText(/Teto não identificado/)).toBeInTheDocument();
  });

  it("inclui e remove habilidades motoras opcionais", async () => {
    const user = userEvent.setup();
    renderForm();
    await completeIdentification(user);

    const motorToggle = screen.getByRole("checkbox", { name: /Incluir habilidades motoras/ });
    await user.click(motorToggle);
    expect(screen.getByText("Habilidades motoras grossas")).toBeInTheDocument();
    expect(screen.getAllByLabelText("Escore bruto")).toHaveLength(11);

    await user.click(motorToggle);
    expect(screen.queryByText("Habilidades motoras grossas")).not.toBeInTheDocument();
    expect(screen.getAllByLabelText("Escore bruto")).toHaveLength(9);
  });

  it("salva a correção e redireciona para o resultado", async () => {
    const user = userEvent.setup();
    renderForm();

    await completeIdentification(user);
    await completeRawScores(user);
    expect(screen.getByText("Conversões padronizadas")).toBeInTheDocument();
    await completeConversions(user);
    expect(screen.getByText("Dados complementares e interpretação")).toBeInTheDocument();

    await user.type(
      screen.getByLabelText("Interpretação do profissional"),
      "Interpretação sintética para teste.",
    );
    await user.click(screen.getByRole("button", { name: "Revisar correção" }));

    await user.click(screen.getByRole("checkbox", { name: /Confirmo que conferi/ }));
    await user.click(screen.getByRole("button", { name: "Salvar e vincular ao paciente" }));

    await waitFor(() => {
      expect(mocks.apiFromBrowser).toHaveBeenCalledTimes(1);
    });

    const [path, options] = mocks.apiFromBrowser.mock.calls[0] as [
      string,
      { method: string; body: AssessmentCreatePayload },
    ];
    expect(path).toBe("/organizations/org-1/assessments");
    expect(options.method).toBe("POST");
    expect(options.body.patient_id).toBe("patient-1");
    expect(options.body.content).toMatchObject({
      instrument_code: "vineland3",
      form: "interview_comprehensive",
      instrument_version: "Adaptação brasileira",
      respondent: "Cuidadora sintética",
      application_date: "2026-12-10",
      conversion_verified: true,
      interpretation: "Interpretação sintética para teste.",
    });
    const content = vinelandContent(options.body);
    expect(content.subdomains).toHaveLength(9);
    expect(content.subdomains[0]).toMatchObject({
      code: "communication_receptive",
      raw_score: 10,
      v_scale: 10,
      scoring_method: "manual",
    });
    expect(content.domains).toHaveLength(3);
    expect(content.abc.standard_score).toBe(90);

    expect(mocks.router.push).toHaveBeenCalledWith("/app/assessments/assessment-1");
    expect(mocks.router.refresh).toHaveBeenCalled();
  }, 20_000);

  it("salva formulário de domínios sem subdomínios", async () => {
    const user = userEvent.setup();
    renderForm();

    await user.selectOptions(screen.getByLabelText("Formulário"), "parent_caregiver_domains");
    await completeIdentification(user);

    expect(
      screen.getByText(/Este formulário de domínios não produz escores por subdomínio/),
    ).toBeInTheDocument();
    expect(screen.queryAllByLabelText("Escore bruto")).toHaveLength(0);

    await user.click(screen.getByRole("button", { name: "Avançar" }));
    expect(screen.getByText("Conversões padronizadas")).toBeInTheDocument();
    expect(
      screen.queryByText("Escala v por subdomínio (média 15, desvio-padrão 3)"),
    ).not.toBeInTheDocument();

    for (const input of screen.getAllByLabelText("Escore padrão")) {
      await user.type(input, "90");
    }
    await user.click(screen.getByRole("button", { name: "Avançar" }));
    await user.click(screen.getByRole("button", { name: "Revisar correção" }));
    await user.click(screen.getByRole("checkbox", { name: /Confirmo que conferi/ }));
    await user.click(screen.getByRole("button", { name: "Salvar e vincular ao paciente" }));

    await waitFor(() => {
      expect(mocks.apiFromBrowser).toHaveBeenCalledTimes(1);
    });

    const [, options] = mocks.apiFromBrowser.mock.calls[0] as [
      string,
      { body: AssessmentCreatePayload },
    ];
    const content = vinelandContent(options.body);
    expect(content.form).toBe("parent_caregiver_domains");
    expect(content.subdomains).toEqual([]);
  }, 20_000);

  it("orienta cadastro quando não há pacientes", async () => {
    const user = userEvent.setup();
    renderForm([]);

    expect(screen.getByText(/Nenhum paciente cadastrado/)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Data da aplicação"), {
      target: { value: "2999-01-01" },
    });
    await user.type(screen.getByLabelText("Versão ou adaptação"), "Adaptação brasileira");
    await user.type(screen.getByLabelText("Respondente"), "Cuidadora sintética");
    await user.click(screen.getByRole("button", { name: "Avançar" }));

    expect(
      screen.getByText("Selecione o paciente que será vinculado à correção."),
    ).toBeInTheDocument();
    expect(screen.getByText("A data da aplicação não pode estar no futuro.")).toBeInTheDocument();
    expect(screen.getByText("Identificação da aplicação")).toBeInTheDocument();
  });

  it("navega entre etapas concluídas e permite voltar", async () => {
    const user = userEvent.setup();
    renderForm();
    await completeIdentification(user);

    await user.click(screen.getByRole("button", { name: "Identificação" }));
    expect(screen.getByLabelText("Versão ou adaptação")).toHaveValue("Adaptação brasileira");

    await user.click(screen.getByRole("button", { name: "Voltar" }));
    expect(screen.getByText("Identificação da aplicação")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Escores brutos" }));
    expect(screen.getByText("Escores brutos por subdomínio")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Voltar" }));
    expect(screen.getByText("Identificação da aplicação")).toBeInTheDocument();
  });

  it("valida conversões e complementares e trata erro da API", async () => {
    const user = userEvent.setup();
    renderForm();

    await completeIdentification(user);
    await completeRawScores(user);

    await user.click(screen.getByRole("button", { name: "Avançar" }));
    expect(screen.getAllByText("Informe a escala v entre 1 e 99.").length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Informe o escore padrão de/)).toHaveLength(4);

    for (const label of SUBDOMAIN_LABELS) {
      await user.type(screen.getByLabelText(label), "10");
    }
    const standardInputs = screen.getAllByLabelText("Escore padrão");
    for (const [index, input] of standardInputs.entries()) {
      await user.type(input, index === standardInputs.length - 1 ? "88" : "90");
    }

    const percentiles = screen.getAllByLabelText("Percentil (opcional)");
    await user.type(percentiles[0], "150");
    await user.click(screen.getByRole("button", { name: "Avançar" }));
    expect(screen.getByText("O percentil deve estar entre 0 e 100.")).toBeInTheDocument();

    await user.clear(percentiles[0]);
    await user.type(percentiles[0], "25");

    const ciLevels = screen.getAllByLabelText("Nível do IC (%)");
    const ciLowers = screen.getAllByLabelText("IC inferior");
    const ciUppers = screen.getAllByLabelText("IC superior");

    await user.type(ciLowers[0], "80");
    await user.click(screen.getByRole("button", { name: "Avançar" }));
    expect(
      screen.getAllByText("Informe os dois limites do intervalo de confiança.").length,
    ).toBeGreaterThan(0);
    expect(
      screen.getAllByText("Informe o nível do intervalo de confiança (1 a 99).").length,
    ).toBeGreaterThan(0);

    await user.type(ciLevels[0], "90");
    await user.type(ciUppers[0], "100");
    await user.type(percentiles[3], "19.5");
    await user.type(ciLevels[3], "90");
    await user.type(ciLowers[3], "80");
    await user.type(ciUppers[3], "96");
    await user.click(screen.getByRole("button", { name: "Avançar" }));
    expect(screen.getByText("Dados complementares e interpretação")).toBeInTheDocument();

    await user.type(screen.getAllByLabelText("Idade equivalente")[0], "5 anos");
    const gsvInput = screen.getAllByLabelText("GSV")[0];
    await user.type(gsvInput, "1000");
    await user.click(screen.getByRole("button", { name: "Revisar correção" }));
    expect(screen.getByText("Informe o GSV entre 0 e 999.")).toBeInTheDocument();

    await user.clear(gsvInput);
    await user.type(gsvInput, "12");

    const internalizing = screen.getByLabelText("Internalizantes (escala v)");
    const externalizing = screen.getByLabelText("Externalizantes (escala v)");
    await user.type(internalizing, "0");
    await user.click(screen.getByRole("button", { name: "Revisar correção" }));
    expect(screen.getByText("Informe a escala v entre 1 e 99.")).toBeInTheDocument();

    await user.clear(internalizing);
    await user.type(internalizing, "12");
    await user.type(externalizing, "8");
    await user.type(
      screen.getByLabelText("Itens críticos observados (opcional)"),
      "Item crítico sintético.",
    );
    await user.type(
      screen.getByLabelText("Interpretação do profissional"),
      "Interpretação complementar sintética.",
    );
    await user.click(screen.getByRole("button", { name: "Revisar correção" }));

    expect(screen.getByText(/Padrão 90 · percentil 25 · IC 90%: 80–100/)).toBeInTheDocument();
    expect(screen.getByText(/Padrão 88 · percentil 19.5 · IC 90%: 80–96/)).toBeInTheDocument();

    mocks.apiFromBrowser.mockRejectedValueOnce(
      new ApiError(422, "validation_error", "Dados inválidos.", [
        { field: "content", message: "Mensagem sintética da API." },
      ]),
    );
    await user.click(screen.getByRole("checkbox", { name: /Confirmo que conferi/ }));
    await user.click(screen.getByRole("button", { name: "Salvar e vincular ao paciente" }));
    await waitFor(() => {
      expect(screen.getByText("Mensagem sintética da API.")).toBeInTheDocument();
    });

    await user.click(screen.getByRole("button", { name: "Salvar e vincular ao paciente" }));
    await waitFor(() => {
      expect(mocks.router.push).toHaveBeenCalledWith("/app/assessments/assessment-1");
    });

    const [, options] = mocks.apiFromBrowser.mock.calls.at(-1) as [
      string,
      { body: AssessmentCreatePayload },
    ];
    const content = vinelandContent(options.body);
    expect(content.domains[0]).toMatchObject({
      code: "communication",
      standard_score: 90,
      percentile: 25,
      ci_level: 90,
      ci_lower: 80,
      ci_upper: 100,
    });
    expect(content.abc).toMatchObject({
      standard_score: 88,
      percentile: 19.5,
      ci_level: 90,
      ci_lower: 80,
      ci_upper: 96,
    });
    expect(content.subdomains[0]).toMatchObject({
      age_equivalent: "5 anos",
      gsv: 12,
    });
    expect(content.maladaptive).toEqual({
      internalizing_v: 12,
      externalizing_v: 8,
      critical_items: "Item crítico sintético.",
    });
    expect(content.interpretation).toBe("Interpretação complementar sintética.");
  }, 40_000);

  it("exige confirmação das conversões antes de salvar", async () => {
    const user = userEvent.setup();
    renderForm();

    await completeIdentification(user);
    await completeRawScores(user);
    await completeConversions(user);
    await user.click(screen.getByRole("button", { name: "Revisar correção" }));
    await user.click(screen.getByRole("button", { name: "Salvar e vincular ao paciente" }));

    expect(screen.getByText("Confirme a conferência das conversões oficiais.")).toBeInTheDocument();
    expect(mocks.apiFromBrowser).not.toHaveBeenCalled();
  }, 20_000);
});
