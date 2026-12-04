const FALLBACK_MESSAGE = "Não foi possível concluir a solicitação. Tente novamente.";

export function translateAuthError(message: string): string {
  const normalized = message.toLowerCase();

  if (normalized.includes("invalid login credentials")) {
    return "E-mail ou senha incorretos.";
  }
  if (normalized.includes("email not confirmed")) {
    return "Confirme seu e-mail antes de entrar. Verifique sua caixa de entrada.";
  }
  if (normalized.includes("user already registered")) {
    return "Já existe uma conta com este e-mail. Entre ou recupere sua senha.";
  }
  if (normalized.includes("password should be at least")) {
    return "A senha não atende ao tamanho mínimo exigido.";
  }
  if (
    normalized.includes("same password") ||
    normalized.includes("different from the old password")
  ) {
    return "A nova senha deve ser diferente da senha atual.";
  }
  if (normalized.includes("rate limit") || normalized.includes("too many")) {
    return "Muitas tentativas. Aguarde alguns minutos e tente novamente.";
  }
  if (normalized.includes("expired") || normalized.includes("invalid token")) {
    return "O link expirou ou é inválido. Solicite um novo.";
  }
  if (normalized.includes("fetch") || normalized.includes("network")) {
    return "Não foi possível conectar ao serviço de autenticação. Verifique sua conexão.";
  }

  return FALLBACK_MESSAGE;
}
