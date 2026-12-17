const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function validatePatientName(value: string): string | null {
  if (value.trim().length < 2) {
    return "Informe o nome completo do paciente.";
  }
  if (value.trim().length > 200) {
    return "O nome deve ter no máximo 200 caracteres.";
  }
  return null;
}

export function validateBirthDate(value: string): string | null {
  if (!value) {
    return "Informe a data de nascimento.";
  }
  if (value > todayIso()) {
    return "A data de nascimento não pode estar no futuro.";
  }
  if (value < "1900-01-01") {
    return "Data de nascimento inválida.";
  }
  return null;
}

export function validateOptionalEmail(value: string): string | null {
  if (!value.trim()) {
    return null;
  }
  return EMAIL_PATTERN.test(value.trim()) ? null : "Informe um e-mail válido.";
}

export function validateCaseTitle(value: string): string | null {
  if (value.trim().length < 2) {
    return "Informe um título para o caso.";
  }
  if (value.trim().length > 200) {
    return "O título deve ter no máximo 200 caracteres.";
  }
  return null;
}

export function validateDocumentTitle(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }
  if (trimmed.length < 2) {
    return "O título deve ter pelo menos 2 caracteres.";
  }
  if (trimmed.length > 200) {
    return "O título deve ter no máximo 200 caracteres.";
  }
  return null;
}

export function validateDocumentSection(label: string, value: string): string | null {
  if (!value.trim()) {
    return `Preencha a seção ${label}.`;
  }
  if (value.length > 20_000) {
    return `A seção ${label} deve ter no máximo 20 mil caracteres.`;
  }
  return null;
}

export function validatePlace(value: string): string | null {
  if (value.trim().length < 2) {
    return "Informe o local do documento.";
  }
  if (value.trim().length > 200) {
    return "O local deve ter no máximo 200 caracteres.";
  }
  return null;
}

export function validateDocumentDate(value: string): string | null {
  if (!value) {
    return "Informe a data do documento.";
  }
  if (value > todayIso()) {
    return "A data do documento não pode estar no futuro.";
  }
  if (value < "2000-01-01") {
    return "Data do documento inválida.";
  }
  return null;
}

export function validateAssessmentDate(value: string, birthDate?: string): string | null {
  if (!value) {
    return "Informe a data da aplicação.";
  }
  if (value > todayIso()) {
    return "A data da aplicação não pode estar no futuro.";
  }
  if (value < "2000-01-01") {
    return "Data da aplicação inválida.";
  }
  if (birthDate && value < birthDate) {
    return "A data da aplicação não pode ser anterior ao nascimento.";
  }
  return null;
}
