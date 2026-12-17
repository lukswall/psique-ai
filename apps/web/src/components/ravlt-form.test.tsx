import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { RavltAssessmentForm } from "@/components/app/ravlt-form";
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
  render(<RavltAssessmentForm organizationId="org-1" patients={patients} today="2026-12-10" />);
}

async function completeIdentification(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText("Versão ou adaptação"), "Tabelas licenciadas 2026");
  await user.type(screen.getByLabelText("Respondente"), "Psicólogo sintético");
  await user.click(screen.getByRole("button", { name: "Avançar" }));
}

async function completeLearning(user: ReturnType<typeof userEvent.setup>) {
  const values: Record<string, string> = {
    A1: "5",
    A2: "7",
    A3: "9",
    A4: "11",
    A5: "12",
  };
  for (const [label, value] of Object.entries(values)) {
    await user.type(screen.getByLabelText(new RegExp(`^${label} —`)), value);
  }
  await user.click(screen.getByRole("button", { name: "Avançar" }));
}

async function completeRecall(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText(/^B1 —/), "5");
  await user.type(screen.getByLabelText(/^A6 —/), "10");
  await user.type(screen.getByLabelText(/^A7 —/), "9");
  await user.type(screen.getByLabelText(/^R —/), "13");
  await user.type(screen.getByLabelText("Acertos de reconhecimento (opcional)"), "48");
  await user.click(screen.getByRole("button", { name: "Avançar" }));
}

describe("RavltAssessmentForm", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.apiFromBrowser.mockResolvedValue({ id: "assessment-2" });
  });

  it("valida a identificação e exibe a faixa normativa do RAVLT", async () => {
    const user = userEvent.setup();
    renderForm();

    expect(
      screen.getByText("Idade na aplicação: 8 anos e 2 meses. Faixa normativa: 6 a 8 anos."),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Avançar" }));

    expect(screen.getByText("Informe a versão ou adaptação do instrumento.")).toBeInTheDocument();
    expect(screen.getByText("Informe o respondente da aplicação.")).toBeInTheDocument();
    expect(screen.getByText("Identificação da aplicação")).toBeInTheDocument();
  });

  it("bloqueia aplicações abaixo de 6 anos", async () => {
    const child: Patient = { ...patient, id: "patient-child", birth_date: "2022-06-10" };
    const user = userEvent.setup();
    renderForm([child]);

    await user.type(screen.getByLabelText("Versão ou adaptação"), "Tabelas licenciadas 2026");
    await user.type(screen.getByLabelText("Respondente"), "Psicólogo sintético");
    await user.click(screen.getByRole("button", { name: "Avançar" }));

    expect(
      screen.getByText(
        "O RAVLT está disponível a partir de 6 anos completos na data da aplicação.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByText("Identificação da aplicação")).toBeInTheDocument();
  });

  it("valida tentativas, evocação e reconhecimento", async () => {
    const user = userEvent.setup();
    renderForm();
    await completeIdentification(user);

    await user.click(screen.getByRole("button", { name: "Avançar" }));
    expect(screen.getAllByText(/Informe o escore A\d de 0 a 15\./)).toHaveLength(5);

    const learningValues: Record<string, string> = {
      A1: "5",
      A2: "7",
      A3: "9",
      A4: "11",
      A5: "12",
    };
    for (const [label, value] of Object.entries(learningValues)) {
      await user.type(screen.getByLabelText(new RegExp(`^${label} —`)), value);
    }
    await user.click(screen.getByRole("button", { name: "Avançar" }));

    expect(screen.getByRole("heading", { name: /Interferência, evocação/ })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Avançar" }));
    expect(screen.getByText("Informe o escore B1 de 0 a 15.")).toBeInTheDocument();
    expect(screen.getByText("Informe o escore R de -50 a 15.")).toBeInTheDocument();

    await user.type(screen.getByLabelText(/^B1 —/), "5");
    await user.type(screen.getByLabelText(/^A6 —/), "10");
    await user.type(screen.getByLabelText(/^A7 —/), "9");
    await user.type(screen.getByLabelText(/^R —/), "-10");
    await user.type(screen.getByLabelText("Acertos de reconhecimento (opcional)"), "51");
    await user.click(screen.getByRole("button", { name: "Avançar" }));

    expect(
      screen.getByText("Os acertos de reconhecimento devem ser inteiros de 0 a 50."),
    ).toBeInTheDocument();

    const derivedTable = screen.getByRole("table", {
      name: "Índices derivados calculados a partir das tentativas",
    });
    expect(within(derivedTable).getByText("44")).toBeInTheDocument();
    expect(within(derivedTable).getByText("19")).toBeInTheDocument();
    expect(within(derivedTable).getByText("0,90")).toBeInTheDocument();
    expect(within(derivedTable).getByText("1,00")).toBeInTheDocument();
    expect(within(derivedTable).getByText("0,83")).toBeInTheDocument();
    expect(
      within(derivedTable).getByText("Aprendizagem ao longo das tentativas"),
    ).toBeInTheDocument();
    expect(within(derivedTable).getByText("Velocidade de esquecimento")).toBeInTheDocument();
    expect(within(derivedTable).getByText("Interferência proativa")).toBeInTheDocument();
    expect(within(derivedTable).getByText("Interferência retroativa")).toBeInTheDocument();

    await user.clear(screen.getByLabelText("Acertos de reconhecimento (opcional)"));
    await user.type(screen.getByLabelText("Acertos de reconhecimento (opcional)"), "48");
    await user.click(screen.getByRole("button", { name: "Avançar" }));

    expect(
      screen.getByRole("heading", { name: "Interpretação do profissional" }),
    ).toBeInTheDocument();
  }, 20_000);

  it("salva a correção do RAVLT e redireciona para o detalhe", async () => {
    const user = userEvent.setup();
    renderForm();

    await completeIdentification(user);
    await completeLearning(user);
    await completeRecall(user);

    await user.type(
      screen.getByLabelText("Interpretação do profissional"),
      "Interpretação sintética do RAVLT.",
    );
    await user.click(screen.getByRole("button", { name: "Revisar correção" }));

    const normLine = screen.getByText(/^Faixa normativa:/).closest("p");
    expect(normLine?.textContent).toContain("6 a 8 anos");
    expect(screen.getByText("Total (A1–A5)")).toBeInTheDocument();

    await user.click(screen.getByRole("checkbox", { name: /Confirmo que conferi a faixa etária/ }));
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
      instrument_code: "ravlt",
      form: "full_form",
      instrument_version: "Tabelas licenciadas 2026",
      respondent: "Psicólogo sintético",
      application_date: "2026-12-10",
      conversion_verified: true,
      interpretation: "Interpretação sintética do RAVLT.",
    });
    if (options.body.content.instrument_code !== "ravlt") {
      throw new Error("Instrumento inesperado no payload.");
    }
    expect(options.body.content.scores).toEqual({
      a1: 5,
      a2: 7,
      a3: 9,
      a4: 11,
      a5: 12,
      b1: 5,
      a6: 10,
      a7: 9,
      r: 13,
      recognition_hits: 48,
    });

    expect(mocks.router.push).toHaveBeenCalledWith("/app/assessments/assessment-2");
    expect(mocks.router.refresh).toHaveBeenCalled();
  }, 30_000);

  it("exige confirmação das tabelas e trata erros da API", async () => {
    const user = userEvent.setup();
    renderForm();

    await completeIdentification(user);
    await completeLearning(user);
    await completeRecall(user);
    await user.click(screen.getByRole("button", { name: "Revisar correção" }));

    expect(screen.getByText("Não informada nesta correção.")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Salvar e vincular ao paciente" }));
    expect(
      screen.getByText("Confirme a conferência das tabelas normativas licenciadas."),
    ).toBeInTheDocument();
    expect(mocks.apiFromBrowser).not.toHaveBeenCalled();

    await user.click(screen.getByRole("checkbox", { name: /Confirmo que conferi a faixa etária/ }));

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
  }, 30_000);

  it("marca índices com denominador zero como não calculáveis", async () => {
    const user = userEvent.setup();
    renderForm();
    await completeIdentification(user);

    const learningValues: Record<string, string> = {
      A1: "0",
      A2: "0",
      A3: "0",
      A4: "0",
      A5: "0",
    };
    for (const [label, value] of Object.entries(learningValues)) {
      await user.type(screen.getByLabelText(new RegExp(`^${label} —`)), value);
    }
    await user.click(screen.getByRole("button", { name: "Avançar" }));

    const derivedTable = screen.getByRole("table", {
      name: "Índices derivados calculados a partir das tentativas",
    });
    expect(within(derivedTable).getAllByText("—")).toHaveLength(5);

    await user.type(screen.getByLabelText(/^B1 —/), "0");
    await user.type(screen.getByLabelText(/^A6 —/), "0");
    await user.type(screen.getByLabelText(/^A7 —/), "0");
    await user.type(screen.getByLabelText(/^R —/), "0");

    expect(within(derivedTable).getByText("A6 = 0: não calculável")).toBeInTheDocument();
    expect(within(derivedTable).getByText("A1 = 0: não calculável")).toBeInTheDocument();
    expect(within(derivedTable).getByText("A5 = 0: não calculável")).toBeInTheDocument();
  });

  it("pré-seleciona o paciente informado no atalho", () => {
    const other: Patient = {
      ...patient,
      id: "patient-2",
      full_name: "Paciente Sintético Beta",
    };
    render(
      <RavltAssessmentForm
        organizationId="org-1"
        patients={[patient, other]}
        defaultPatientId="patient-2"
        today="2026-12-10"
      />,
    );

    expect(screen.getByLabelText("Paciente")).toHaveValue("patient-2");
  });

  it("retorna à primeira etapa com erro ao salvar uma revisão inválida", async () => {
    const user = userEvent.setup();
    renderForm();

    await completeIdentification(user);
    await completeLearning(user);
    await completeRecall(user);
    await user.click(screen.getByRole("button", { name: "Revisar correção" }));

    await user.click(screen.getByRole("button", { name: "Aprendizagem" }));
    await user.clear(screen.getByLabelText(/^A1 —/));
    await user.click(screen.getByRole("button", { name: "Revisão" }));
    await user.click(screen.getByRole("button", { name: "Salvar e vincular ao paciente" }));

    expect(screen.getByText("Informe o escore A1 de 0 a 15.")).toBeInTheDocument();
    expect(screen.getByText("Tentativas de aprendizagem da lista A")).toBeInTheDocument();
    expect(mocks.apiFromBrowser).not.toHaveBeenCalled();
  }, 20_000);

  it("navega entre etapas concluídas e permite voltar", async () => {
    const user = userEvent.setup();
    renderForm();
    await completeIdentification(user);

    await user.click(screen.getByRole("button", { name: "Identificação" }));
    expect(screen.getByLabelText("Versão ou adaptação")).toHaveValue("Tabelas licenciadas 2026");

    await user.click(screen.getByRole("button", { name: "Voltar" }));
    expect(screen.getByText("Identificação da aplicação")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Aprendizagem" }));
    expect(screen.getByText("Tentativas de aprendizagem da lista A")).toBeInTheDocument();
  });

  it("orienta cadastro quando não há pacientes e valida datas", async () => {
    const user = userEvent.setup();
    renderForm([]);

    expect(screen.getByText(/Nenhum paciente cadastrado/)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("Data da aplicação"), {
      target: { value: "2999-01-01" },
    });
    await user.type(screen.getByLabelText("Versão ou adaptação"), "Tabelas licenciadas 2026");
    await user.type(screen.getByLabelText("Respondente"), "Psicólogo sintético");
    await user.click(screen.getByRole("button", { name: "Avançar" }));

    expect(
      screen.getByText("Selecione o paciente que será vinculado à correção."),
    ).toBeInTheDocument();
    expect(screen.getByText("A data da aplicação não pode estar no futuro.")).toBeInTheDocument();
  });
});
