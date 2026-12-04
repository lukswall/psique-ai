const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateEmail(value: string): string | null {
  const email = value.trim();
  if (!email) {
    return "Informe seu e-mail.";
  }
  if (!EMAIL_PATTERN.test(email)) {
    return "Informe um e-mail válido.";
  }
  return null;
}

export function validatePassword(value: string): string | null {
  if (!value) {
    return "Informe uma senha.";
  }
  if (value.length < 8) {
    return "A senha deve ter pelo menos 8 caracteres.";
  }
  return null;
}

export function validatePasswordConfirmation(
  password: string,
  confirmation: string,
): string | null {
  if (!confirmation) {
    return "Confirme a senha.";
  }
  if (password !== confirmation) {
    return "As senhas não coincidem.";
  }
  return null;
}

export function validateFullName(value: string): string | null {
  const name = value.trim();
  if (!name) {
    return "Informe seu nome completo.";
  }
  if (name.length < 3) {
    return "Informe seu nome completo.";
  }
  return null;
}

export function validateOrganizationName(value: string): string | null {
  const name = value.trim();
  if (!name) {
    return "Informe o nome da organização.";
  }
  if (name.length < 2) {
    return "O nome da organização deve ter pelo menos 2 caracteres.";
  }
  return null;
}
