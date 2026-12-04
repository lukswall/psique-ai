export const UFS = [
  "AC",
  "AL",
  "AP",
  "AM",
  "BA",
  "CE",
  "DF",
  "ES",
  "GO",
  "MA",
  "MT",
  "MS",
  "MG",
  "PA",
  "PB",
  "PR",
  "PE",
  "PI",
  "RJ",
  "RN",
  "RS",
  "RO",
  "RR",
  "SC",
  "SP",
  "SE",
  "TO",
] as const;

export type Uf = (typeof UFS)[number];

export function normalizeCrpUf(value: string): string {
  return value.trim().toUpperCase();
}

export function isValidCrpUf(value: string): boolean {
  return UFS.includes(normalizeCrpUf(value) as Uf);
}

export function validateCrpNumber(value: string): string | null {
  const digits = value.replace(/\D/g, "");
  if (!digits) {
    return "Informe o número do CRP.";
  }
  if (!/^\d{4,6}$/.test(digits)) {
    return "O CRP deve ter de 4 a 6 dígitos.";
  }
  return null;
}

export function validateCrp(value: string, uf: string): string | null {
  const numberError = validateCrpNumber(value);
  if (numberError) {
    return numberError;
  }
  if (!isValidCrpUf(uf)) {
    return "Selecione a UF do CRP.";
  }
  return null;
}

export function formatCrp(number: string | null, uf: string | null): string {
  if (!number || !uf) {
    return "Não informado";
  }
  return `${number}/${uf}`;
}
