import { describe, expect, it } from "vitest";

import { translateAuthError } from "./messages";

describe("translateAuthError", () => {
  it.each([
    ["Invalid login credentials", "E-mail ou senha incorretos."],
    ["Email not confirmed", "Confirme seu e-mail antes de entrar. Verifique sua caixa de entrada."],
    [
      "User already registered",
      "Já existe uma conta com este e-mail. Entre ou recupere sua senha.",
    ],
    ["Password should be at least 8 characters", "A senha não atende ao tamanho mínimo exigido."],
    [
      "New password should be different from the old password",
      "A nova senha deve ser diferente da senha atual.",
    ],
    ["Email rate limit exceeded", "Muitas tentativas. Aguarde alguns minutos e tente novamente."],
    ["Token has expired or is invalid", "O link expirou ou é inválido. Solicite um novo."],
    [
      "Failed to fetch",
      "Não foi possível conectar ao serviço de autenticação. Verifique sua conexão.",
    ],
  ])("traduz %s", (input, expected) => {
    expect(translateAuthError(input)).toBe(expected);
  });

  it("usa mensagem genérica para erros desconhecidos", () => {
    expect(translateAuthError("unexpected")).toBe(
      "Não foi possível concluir a solicitação. Tente novamente.",
    );
  });
});
