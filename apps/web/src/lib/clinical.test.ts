import { describe, expect, it } from "vitest";

import { caseStatusLabel, documentStatusLabel, documentTypeLabel } from "./clinical";
import {
  todayIso,
  validateAssessmentDate,
  validateBirthDate,
  validateCaseTitle,
  validateDocumentDate,
  validateDocumentSection,
  validateDocumentTitle,
  validateOptionalEmail,
  validatePatientName,
  validatePlace,
} from "./validation/clinical";

describe("validação clínica", () => {
  it("valida nome do paciente", () => {
    expect(validatePatientName("A")).toBe("Informe o nome completo do paciente.");
    expect(validatePatientName("  ")).toBe("Informe o nome completo do paciente.");
    expect(validatePatientName("A".repeat(201))).toMatch(/200/);
    expect(validatePatientName("Paciente Sintético Alfa")).toBeNull();
  });

  it("valida data de nascimento", () => {
    expect(validateBirthDate("")).toBe("Informe a data de nascimento.");
    expect(validateBirthDate("1899-12-31")).toBe("Data de nascimento inválida.");
    expect(validateBirthDate("2999-01-01")).toBe("A data de nascimento não pode estar no futuro.");
    expect(validateBirthDate("1990-01-01")).toBeNull();
    expect(validateBirthDate(todayIso())).toBeNull();
  });

  it("valida e-mail opcional", () => {
    expect(validateOptionalEmail("")).toBeNull();
    expect(validateOptionalEmail("invalido")).toBe("Informe um e-mail válido.");
    expect(validateOptionalEmail("paciente@example.com")).toBeNull();
  });

  it("valida título do caso", () => {
    expect(validateCaseTitle("A")).toBe("Informe um título para o caso.");
    expect(validateCaseTitle("A".repeat(201))).toMatch(/200/);
    expect(validateCaseTitle("Avaliação inicial")).toBeNull();
  });

  it("valida título opcional do documento", () => {
    expect(validateDocumentTitle("")).toBeNull();
    expect(validateDocumentTitle("  ")).toBeNull();
    expect(validateDocumentTitle("A")).toBe("O título deve ter pelo menos 2 caracteres.");
    expect(validateDocumentTitle("A".repeat(201))).toMatch(/200/);
    expect(validateDocumentTitle("Laudo sintético")).toBeNull();
  });

  it("valida seções e local do documento", () => {
    expect(validateDocumentSection("Motivo", "  ")).toBe("Preencha a seção Motivo.");
    expect(validateDocumentSection("Motivo", "x".repeat(20_001))).toMatch(/20 mil/);
    expect(validateDocumentSection("Motivo", "Texto sintético.")).toBeNull();
    expect(validatePlace("A")).toBe("Informe o local do documento.");
    expect(validatePlace("A".repeat(201))).toMatch(/200/);
    expect(validatePlace("São Paulo")).toBeNull();
  });

  it("valida data do documento", () => {
    expect(validateDocumentDate("")).toBe("Informe a data do documento.");
    expect(validateDocumentDate("1999-12-31")).toBe("Data do documento inválida.");
    expect(validateDocumentDate("2999-01-01")).toBe(
      "A data do documento não pode estar no futuro.",
    );
    expect(validateDocumentDate("2026-12-05")).toBeNull();
  });

  it("valida data da aplicação do teste", () => {
    expect(validateAssessmentDate("")).toBe("Informe a data da aplicação.");
    expect(validateAssessmentDate("1999-12-31")).toBe("Data da aplicação inválida.");
    expect(validateAssessmentDate("2999-01-01")).toBe(
      "A data da aplicação não pode estar no futuro.",
    );
    expect(validateAssessmentDate("2019-01-01", "2020-01-01")).toBe(
      "A data da aplicação não pode ser anterior ao nascimento.",
    );
    expect(validateAssessmentDate("2026-12-05", "2018-09-15")).toBeNull();
  });
});

describe("rótulos clínicos", () => {
  it("traduz tipos, estados e situações do caso", () => {
    expect(documentTypeLabel("laudo")).toBe("Laudo");
    expect(documentTypeLabel("outro")).toBe("Documento");
    expect(documentStatusLabel("draft")).toBe("Rascunho");
    expect(documentStatusLabel("approved")).toBe("Aprovado");
    expect(documentStatusLabel("custom")).toBe("custom");
    expect(caseStatusLabel("open")).toBe("Aberto");
    expect(caseStatusLabel("closed")).toBe("Fechado");
    expect(caseStatusLabel("custom")).toBe("custom");
  });
});
