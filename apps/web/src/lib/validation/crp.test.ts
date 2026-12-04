import { describe, expect, it } from "vitest";

import { formatCrp, isValidCrpUf, normalizeCrpUf, validateCrp, validateCrpNumber } from "./crp";

describe("CRP", () => {
  it("normaliza e valida UF", () => {
    expect(normalizeCrpUf(" sp ")).toBe("SP");
    expect(isValidCrpUf("sp")).toBe(true);
    expect(isValidCrpUf("XX")).toBe(false);
  });

  it("valida número do CRP", () => {
    expect(validateCrpNumber("")).toBe("Informe o número do CRP.");
    expect(validateCrpNumber("123")).toBe("O CRP deve ter de 4 a 6 dígitos.");
    expect(validateCrpNumber("1234567")).toBe("O CRP deve ter de 4 a 6 dígitos.");
    expect(validateCrpNumber("12.345")).toBeNull();
  });

  it("valida número e UF em conjunto", () => {
    expect(validateCrp("123", "SP")).toBe("O CRP deve ter de 4 a 6 dígitos.");
    expect(validateCrp("12345", "")).toBe("Selecione a UF do CRP.");
    expect(validateCrp("12345", "SP")).toBeNull();
  });

  it("formata o CRP para exibição", () => {
    expect(formatCrp(null, null)).toBe("Não informado");
    expect(formatCrp("12345", null)).toBe("Não informado");
    expect(formatCrp("12345", "SP")).toBe("12345/SP");
  });
});
