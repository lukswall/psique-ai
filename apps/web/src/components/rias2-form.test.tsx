import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { Rias2AssessmentForm } from "@/components/app/rias2-form";
import { ApiError } from "@/lib/api/client";
import type { AssessmentCreatePayload, Patient } from "@/lib/api/types";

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

function renderForm(patients: Patient[] = [patient]) {
  render(<Rias2AssessmentForm organizationId="org-1" patients={patients} today="2026-12-10" />);
}

async function completeIdentification(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText("Versão ou adaptação"), "Edição licenciada 2015");
  await user.type(screen.getByLabelText("Respondente"), "Psicóloga sintética");
  await user.click(screen.getByRole("button", { name: "Avançar" }));
}

async function completeSubtests(user: ReturnType<typeof userEvent.setup>) {
  const rawInputs = screen.getAllByLabelText("Escore bruto");
  for (const [index, input] of rawInputs.entries()) {
    await user.type(input, String(10 + index));
  }
  const tInputs = screen.getAllByLabelText("Escore T");
  for (const input of tInputs) {
    await user.type(input, "50");
  }
  await user.click(screen.getByRole("button", { name: "Avançar" }));
}

async function completeIndexes(user: ReturnType<typeof userEvent.setup>) {
  const standardInputs = screen.getAllByLabelText("Escore padrão");
  for (const input of standardInputs) {
    await user.type(input, "100");
  }
  await user.click(screen.getByRole("button", { name: "Avançar" }));
}

describe("Rias2AssessmentForm", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.apiFromBrowser.mockResolvedValue({ id: "assessment-2" });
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

  it("inclui e remove os blocos opcionais de memória e processamento rápido", async () => {
    const user = userEvent.setup();
    renderForm();
    await completeIdentification(user);

    expect(screen.getAllByLabelText("Escore bruto")).toHaveLength(4);

    const memoryToggle = screen.getByRole("checkbox", {
      name: /Incluir subtestes de memória \(CMX\)/,
    });
    const speededToggle = screen.getByRole("checkbox", {
      name: /Incluir subtestes de processamento rápido \(SPI\)/,
    });

    await user.click(memoryToggle);
    expect(screen.getByText(/Verbal Memory \(memória verbal\)/)).toBeInTheDocument();
    expect(screen.getAllByLabelText("Escore bruto")).toHaveLength(6);

    await user.click(speededToggle);
    expect(screen.getByText("Processamento rápido — verbal")).toBeInTheDocument();
    expect(screen.getAllByLabelText("Escore bruto")).toHaveLength(8);

    await user.click(memoryToggle);
    expect(screen.queryByText(/Verbal Memory \(memória verbal\)/)).not.toBeInTheDocument();
    expect(screen.getAllByLabelText("Escore bruto")).toHaveLength(6);

    await user.click(speededToggle);
    expect(screen.getAllByLabelText("Escore bruto")).toHaveLength(4);
  });

  it("valida subtestes, índices e campos opcionais", async () => {
    const user = userEvent.setup();
    renderForm();
    await completeIdentification(user);

    await user.click(screen.getByRole("button", { name: "Avançar" }));
    expect(screen.getAllByText("Informe o escore bruto entre 0 e 999.")).toHaveLength(4);
    expect(screen.getAllByText("Informe o escore T entre 1 e 99.")).toHaveLength(4);

    const rawInputs = screen.getAllByLabelText("Escore bruto");
    const tInputs = screen.getAllByLabelText("Escore T");
    await user.type(rawInputs[0], "1000");
    await user.type(tInputs[0], "0");
    for (let index = 1; index < rawInputs.length; index += 1) {
      await user.type(rawInputs[index], "10");
      await user.type(tInputs[index], "50");
    }
    await user.click(screen.getByRole("button", { name: "Avançar" }));
    expect(screen.getByText("Informe o escore bruto entre 0 e 999.")).toBeInTheDocument();

    await user.clear(rawInputs[0]);
    await user.type(rawInputs[0], "10");
    await user.clear(tInputs[0]);
    await user.type(tInputs[0], "50");
    await user.click(screen.getByRole("button", { name: "Avançar" }));

    expect(screen.getByText("Conversões dos índices")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Avançar" }));
    expect(screen.getAllByText(/Informe o escore padrão de/)).toHaveLength(3);

    const standardInputs = screen.getAllByLabelText("Escore padrão");
    for (const input of standardInputs) {
      await user.type(input, "100");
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
    await user.type(ciUppers[0], "95");
    await user.click(screen.getByRole("button", { name: "Avançar" }));
    expect(screen.getAllByText("O intervalo deve conter o escore padrão.").length).toBeGreaterThan(
      0,
    );

    await user.clear(ciLowers[0]);
    await user.type(ciLowers[0], "90");
    await user.clear(ciUppers[0]);
    await user.type(ciUppers[0], "105");
    await user.click(screen.getByRole("button", { name: "Avançar" }));
    expect(
      screen.getByRole("heading", { name: "Interpretação do profissional" }),
    ).toBeInTheDocument();
  }, 20_000);

  it("salva a correção do RIAS-2 com blocos opcionais e redireciona", async () => {
    const user = userEvent.setup();
    renderForm();

    await completeIdentification(user);

    await user.click(screen.getByRole("checkbox", { name: /Incluir subtestes de memória/ }));
    await user.click(
      screen.getByRole("checkbox", { name: /Incluir subtestes de processamento rápido/ }),
    );
    await completeSubtests(user);

    const indexFields = screen.getAllByRole("group");
    expect(indexFields).toHaveLength(5);

    const cixGroup = screen.getByRole("group", {
      name: /CIX — Índice de Inteligência Composto/,
    });
    await user.type(within(cixGroup).getByLabelText("Escore padrão"), "92");
    await user.type(within(cixGroup).getByLabelText("Percentil (opcional)"), "30");
    await user.type(within(cixGroup).getByLabelText("Nível do IC (%)"), "90");
    await user.type(within(cixGroup).getByLabelText("IC inferior"), "84");
    await user.type(within(cixGroup).getByLabelText("IC superior"), "100");

    const cixStandard = within(cixGroup).getByLabelText("Escore padrão");
    for (const input of screen.getAllByLabelText("Escore padrão")) {
      if (input === cixStandard) {
        continue;
      }
      await user.type(input, "100");
    }
    await user.click(screen.getByRole("button", { name: "Avançar" }));

    await user.type(
      screen.getByLabelText("Interpretação do profissional"),
      "Interpretação sintética do RIAS-2.",
    );
    await user.click(screen.getByRole("button", { name: "Revisar correção" }));

    expect(screen.getByText(/Padrão 92 · percentil 30 · IC 90%: 84–100/)).toBeInTheDocument();
    expect(screen.getAllByText(/Padrão 100/).length).toBeGreaterThan(0);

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
      instrument_code: "rias2",
      form: "full_battery",
      instrument_version: "Edição licenciada 2015",
      respondent: "Psicóloga sintética",
      application_date: "2026-12-10",
      conversion_verified: true,
      interpretation: "Interpretação sintética do RIAS-2.",
    });
    if (options.body.content.instrument_code !== "rias2") {
      throw new Error("Instrumento inesperado no payload.");
    }
    expect(options.body.content.subtests).toHaveLength(8);
    expect(options.body.content.subtests[7]).toEqual({
      code: "speeded_processing_nonverbal",
      raw_score: 17,
      t_score: 50,
    });
    expect(options.body.content.indexes).toHaveLength(5);
    expect(options.body.content.indexes[0]).toEqual({
      code: "cix",
      standard_score: 92,
      percentile: 30,
      ci_level: 90,
      ci_lower: 84,
      ci_upper: 100,
    });
    expect(options.body.content.indexes[4]).toMatchObject({
      code: "spi",
      standard_score: 100,
    });

    expect(mocks.router.push).toHaveBeenCalledWith("/app/assessments/assessment-2");
    expect(mocks.router.refresh).toHaveBeenCalled();
  }, 40_000);

  it("exige confirmação das conversões e trata erros da API", async () => {
    const user = userEvent.setup();
    renderForm();

    await completeIdentification(user);
    await completeSubtests(user);
    await completeIndexes(user);
    await user.click(screen.getByRole("button", { name: "Revisar correção" }));

    expect(screen.getByText("Não informada nesta correção.")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Salvar e vincular ao paciente" }));
    expect(screen.getByText("Confirme a conferência das conversões oficiais.")).toBeInTheDocument();
    expect(mocks.apiFromBrowser).not.toHaveBeenCalled();

    await user.click(screen.getByRole("checkbox", { name: /Confirmo que conferi/ }));

    mocks.apiFromBrowser.mockRejectedValueOnce(
      new ApiError(422, "validation_error", "Dados inválidos.", [
        { field: "content", message: "Mensagem sintética da API." },
      ]),
    );
    await user.click(screen.getByRole("button", { name: "Salvar e vincular ao paciente" }));
    await waitFor(() => {
      expect(screen.getByText("Mensagem sintética da API.")).toBeInTheDocument();
    });

    mocks.apiFromBrowser.mockRejectedValueOnce(new Error("falha inesperada"));
    await user.click(screen.getByRole("button", { name: "Salvar e vincular ao paciente" }));
    await waitFor(() => {
      expect(
        screen.getByText("Não foi possível salvar a correção. Revise os dados e tente novamente."),
      ).toBeInTheDocument();
    });

    await user.click(screen.getByRole("button", { name: "Salvar e vincular ao paciente" }));
    await waitFor(() => {
      expect(mocks.router.push).toHaveBeenCalledWith("/app/assessments/assessment-2");
    });

    const [path, options] = mocks.apiFromBrowser.mock.calls.at(-1) as [
      string,
      { body: AssessmentCreatePayload },
    ];
    expect(path).toBe("/organizations/org-1/assessments");
    if (options.body.content.instrument_code !== "rias2") {
      throw new Error("Instrumento inesperado no payload.");
    }
    expect(options.body.content.subtests).toHaveLength(4);
    expect(options.body.content.indexes).toHaveLength(3);
    expect(options.body.content.indexes.map((item) => item.standard_score)).toEqual([
      100, 100, 100,
    ]);
  }, 30_000);

  it("navega entre etapas concluídas e permite voltar", async () => {
    const user = userEvent.setup();
    renderForm();
    await completeIdentification(user);

    await user.click(screen.getByRole("button", { name: "Identificação" }));
    expect(screen.getByLabelText("Versão ou adaptação")).toHaveValue("Edição licenciada 2015");

    await user.click(screen.getByRole("button", { name: "Voltar" }));
    expect(screen.getByText("Identificação da aplicação")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Subtestes" }));
    expect(screen.getByText("Escores brutos e escores T por subteste")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Voltar" }));
    expect(screen.getByText("Identificação da aplicação")).toBeInTheDocument();
  });

  it("orienta cadastro quando não há pacientes e valida datas", async () => {
    const user = userEvent.setup();
    renderForm([]);

    expect(screen.getByText(/Nenhum paciente cadastrado/)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Data da aplicação"), {
      target: { value: "2999-01-01" },
    });
    await user.type(screen.getByLabelText("Versão ou adaptação"), "Edição licenciada 2015");
    await user.type(screen.getByLabelText("Respondente"), "Psicóloga sintética");
    await user.click(screen.getByRole("button", { name: "Avançar" }));

    expect(
      screen.getByText("Selecione o paciente que será vinculado à correção."),
    ).toBeInTheDocument();
    expect(screen.getByText("A data da aplicação não pode estar no futuro.")).toBeInTheDocument();
    expect(screen.getByText("Identificação da aplicação")).toBeInTheDocument();
  });
});
