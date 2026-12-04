import { describe, expect, it } from "vitest";

import {
  validateEmail,
  validateFullName,
  validateOrganizationName,
  validatePassword,
  validatePasswordConfirmation,
} from "./auth";

describe("validação de autenticação", () => {
  it("valida e-mail", () => {
    expect(validateEmail("")).toBe("Informe seu e-mail.");
    expect(validateEmail("invalido")).toBe("Informe um e-mail válido.");
    expect(validateEmail(" ana@example.com ")).toBeNull();
  });

  it("valida senha", () => {
    expect(validatePassword("")).toBe("Informe uma senha.");
    expect(validatePassword("curta")).toBe("A senha deve ter pelo menos 8 caracteres.");
    expect(validatePassword("senha-segura")).toBeNull();
  });

  it("valida confirmação de senha", () => {
    expect(validatePasswordConfirmation("senha-segura", "")).toBe("Confirme a senha.");
    expect(validatePasswordConfirmation("senha-segura", "outra")).toBe("As senhas não coincidem.");
    expect(validatePasswordConfirmation("senha-segura", "senha-segura")).toBeNull();
  });

  it("valida nome completo", () => {
    expect(validateFullName("")).toBe("Informe seu nome completo.");
    expect(validateFullName(" A ")).toBe("Informe seu nome completo.");
    expect(validateFullName("Ana Souza")).toBeNull();
  });

  it("valida nome da organização", () => {
    expect(validateOrganizationName("")).toBe("Informe o nome da organização.");
    expect(validateOrganizationName("A")).toBe(
      "O nome da organização deve ter pelo menos 2 caracteres.",
    );
    expect(validateOrganizationName("Clínica Aurora")).toBeNull();
  });
});
