import { describe, expect, it } from "vitest";

import { firstName, formatDate, formatIsoDate, initials, roleLabel } from "./format";

describe("formatação", () => {
  it("traduz papéis", () => {
    expect(roleLabel("owner")).toBe("Proprietário");
    expect(roleLabel("admin")).toBe("Administrador");
    expect(roleLabel("psychologist")).toBe("Psicólogo");
    expect(roleLabel("custom")).toBe("custom");
  });

  it("formata datas em pt-BR com fuso fixo", () => {
    expect(formatDate("2026-12-03T12:00:00Z")).toBe("03/12/2026");
    expect(formatDate("invalida")).toBe("Data inválida");
  });

  it("formata datas ISO sem deslocamento de fuso", () => {
    expect(formatIsoDate("1990-01-01")).toBe("01/01/1990");
    expect(formatIsoDate("2026-12-05T12:00:00Z")).toBe("05/12/2026");
    expect(formatIsoDate("invalida")).toBe("Data inválida");
  });

  it("extrai primeiro nome", () => {
    expect(firstName("Ana Souza")).toBe("Ana");
    expect(firstName(null)).toBe("");
  });

  it("gera iniciais a partir do nome ou e-mail", () => {
    expect(initials("Ana Souza", "ana@example.com")).toBe("AS");
    expect(initials(null, "bia@example.com")).toBe("BE");
    expect(initials("", "")).toBe("");
  });
});
