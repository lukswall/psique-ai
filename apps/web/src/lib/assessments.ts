import type {
  AssessmentDomainScore,
  AssessmentInstrumentCode,
  AssessmentStandardScore,
  RavltAssessmentContentInput,
  RavltForm,
  RavltIndicatorCode,
  RavltIndicatorStatus,
  RavltScores,
  Rias2AssessmentContentInput,
  Rias2Form,
  Rias2IndexCode,
  Rias2IndexScore,
  Rias2SubtestCode,
  Rias2SubtestScore,
  VinelandAssessmentContentInput,
  VinelandDomainCode,
  VinelandForm,
  VinelandSubdomainCode,
} from "@/lib/api/types";

export const ASSESSMENT_CATEGORIES = [
  {
    slug: "neuropsychology",
    label: "Neuropsicologia",
  },
] as const;

export type AssessmentCategorySlug = (typeof ASSESSMENT_CATEGORIES)[number]["slug"];

export type AssessmentInstrumentStatus = "rules_pending" | "available";

export interface AssessmentInstrument {
  slug: string;
  name: string;
  category: AssessmentCategorySlug;
  description: string;
  status: AssessmentInstrumentStatus;
}

export const ASSESSMENT_INSTRUMENTS: AssessmentInstrument[] = [
  {
    slug: "vineland",
    name: "Vineland-3",
    category: "neuropsychology",
    description:
      "Escalas de comportamento adaptativo. Correção guiada com base/teto e conferência manual das tabelas oficiais.",
    status: "available",
  },
  {
    slug: "rias2",
    name: "RIAS-2",
    category: "neuropsychology",
    description:
      "Escala Reynolds de Avaliação da Inteligência, 2ª edição. Registro de subtestes e índices com conferência manual das tabelas oficiais.",
    status: "available",
  },
  {
    slug: "ravlt",
    name: "RAVLT",
    category: "neuropsychology",
    description:
      "Teste de Aprendizagem Auditivo-Verbal de Rey. Correção automática dos 14 indicadores com tabelas normativas versionadas por faixa etária.",
    status: "available",
  },
];

export function assessmentStatusLabel(status: AssessmentInstrumentStatus): string {
  return status === "available" ? "Disponível" : "Regras pendentes";
}

export const INTERVIEW_COMPREHENSIVE_FORM: VinelandForm = "interview_comprehensive";

export const VINELAND_FORMS: Array<{ value: VinelandForm; label: string }> = [
  { value: "interview_comprehensive", label: "Entrevista — abrangente" },
  { value: "interview_domains", label: "Entrevista — domínios" },
  { value: "parent_caregiver_comprehensive", label: "Pais/cuidadores — abrangente" },
  { value: "parent_caregiver_domains", label: "Pais/cuidadores — domínios" },
  { value: "teacher_comprehensive", label: "Professores — abrangente" },
  { value: "teacher_domains", label: "Professores — domínios" },
];

export const DOMAIN_LEVEL_FORMS: readonly VinelandForm[] = [
  "interview_domains",
  "parent_caregiver_domains",
  "teacher_domains",
];

export function isDomainLevelForm(form: VinelandForm): boolean {
  return DOMAIN_LEVEL_FORMS.includes(form);
}

export interface VinelandSubdomainDefinition {
  code: VinelandSubdomainCode;
  label: string;
  domain: VinelandDomainCode;
}

export const VINELAND_SUBDOMAINS: VinelandSubdomainDefinition[] = [
  {
    code: "communication_receptive",
    label: "Comunicação receptiva",
    domain: "communication",
  },
  {
    code: "communication_expressive",
    label: "Comunicação expressiva",
    domain: "communication",
  },
  {
    code: "communication_written",
    label: "Comunicação escrita",
    domain: "communication",
  },
  {
    code: "daily_living_personal",
    label: "Vida diária pessoal",
    domain: "daily_living",
  },
  {
    code: "daily_living_domestic",
    label: "Vida diária doméstica",
    domain: "daily_living",
  },
  {
    code: "daily_living_community",
    label: "Vida diária na comunidade",
    domain: "daily_living",
  },
  {
    code: "socialization_interpersonal",
    label: "Socialização interpessoal",
    domain: "socialization",
  },
  {
    code: "socialization_play_leisure",
    label: "Socialização — lazer",
    domain: "socialization",
  },
  {
    code: "socialization_coping",
    label: "Socialização — enfrentamento",
    domain: "socialization",
  },
  {
    code: "motor_gross",
    label: "Habilidades motoras grossas",
    domain: "motor",
  },
  {
    code: "motor_fine",
    label: "Habilidades motoras finas",
    domain: "motor",
  },
];

export interface VinelandDomainDefinition {
  code: VinelandDomainCode;
  label: string;
  subdomains: VinelandSubdomainCode[];
}

export const VINELAND_DOMAINS: VinelandDomainDefinition[] = [
  {
    code: "communication",
    label: "Comunicação",
    subdomains: ["communication_receptive", "communication_expressive", "communication_written"],
  },
  {
    code: "daily_living",
    label: "Atividades de vida diária",
    subdomains: ["daily_living_personal", "daily_living_domestic", "daily_living_community"],
  },
  {
    code: "socialization",
    label: "Socialização",
    subdomains: [
      "socialization_interpersonal",
      "socialization_play_leisure",
      "socialization_coping",
    ],
  },
  {
    code: "motor",
    label: "Habilidades motoras",
    subdomains: ["motor_gross", "motor_fine"],
  },
];

export const ASSESSMENT_NEW_PATHS: Record<AssessmentInstrumentCode, string> = {
  vineland3: "/app/assessments/vineland/new",
  rias2: "/app/assessments/rias2/new",
  ravlt: "/app/assessments/ravlt/new",
};

export const RIAS2_FORM: Rias2Form = "full_battery";

export const RIAS2_FORMS: Array<{ value: Rias2Form; label: string }> = [
  { value: "full_battery", label: "Bateria principal — RIAS-2" },
];

export type Rias2SubtestBlock = "verbal_reasoning" | "nonverbal_reasoning" | "memory" | "speeded";

export interface Rias2SubtestDefinition {
  code: Rias2SubtestCode;
  label: string;
  block: Rias2SubtestBlock;
  optional: boolean;
}

export const RIAS2_SUBTESTS: Rias2SubtestDefinition[] = [
  {
    code: "verbal_reasoning",
    label: "Verbal Reasoning (raciocínio verbal)",
    block: "verbal_reasoning",
    optional: false,
  },
  {
    code: "guess_what",
    label: "Guess What (raciocínio verbal)",
    block: "verbal_reasoning",
    optional: false,
  },
  {
    code: "odd_item_out",
    label: "Odd-Item Out (raciocínio não verbal)",
    block: "nonverbal_reasoning",
    optional: false,
  },
  {
    code: "what_is_missing",
    label: "What's Missing? (raciocínio não verbal)",
    block: "nonverbal_reasoning",
    optional: false,
  },
  {
    code: "verbal_memory",
    label: "Verbal Memory (memória verbal)",
    block: "memory",
    optional: true,
  },
  {
    code: "nonverbal_memory",
    label: "Nonverbal Memory (memória não verbal)",
    block: "memory",
    optional: true,
  },
  {
    code: "speeded_processing_verbal",
    label: "Processamento rápido — verbal",
    block: "speeded",
    optional: true,
  },
  {
    code: "speeded_processing_nonverbal",
    label: "Processamento rápido — não verbal",
    block: "speeded",
    optional: true,
  },
];

export const RIAS2_SUBTEST_BLOCKS: Array<{
  key: Rias2SubtestBlock;
  label: string;
  optional: boolean;
}> = [
  { key: "verbal_reasoning", label: "Raciocínio verbal", optional: false },
  { key: "nonverbal_reasoning", label: "Raciocínio não verbal", optional: false },
  { key: "memory", label: "Memória (opcional)", optional: true },
  { key: "speeded", label: "Processamento rápido (opcional)", optional: true },
];

export type Rias2IndexBlock = "core" | "memory" | "speeded";

export interface Rias2IndexDefinition {
  code: Rias2IndexCode;
  label: string;
  shortLabel: string;
  block: Rias2IndexBlock;
  description: string;
}

export const RIAS2_INDICES: Rias2IndexDefinition[] = [
  {
    code: "cix",
    label: "CIX — Índice de Inteligência Composto",
    shortLabel: "CIX",
    block: "core",
    description: "Composto dos quatro subtestes de raciocínio.",
  },
  {
    code: "vix",
    label: "VIX — Índice de Inteligência Verbal",
    shortLabel: "VIX",
    block: "core",
    description: "Composto dos subtestes de raciocínio verbal.",
  },
  {
    code: "nix",
    label: "NIX — Índice de Inteligência Não Verbal",
    shortLabel: "NIX",
    block: "core",
    description: "Composto dos subtestes de raciocínio não verbal.",
  },
  {
    code: "cmx",
    label: "CMX — Índice de Memória Composto",
    shortLabel: "CMX",
    block: "memory",
    description: "Composto dos subtestes de memória verbal e não verbal.",
  },
  {
    code: "spi",
    label: "SPI — Índice de Processamento Rápido",
    shortLabel: "SPI",
    block: "speeded",
    description: "Composto dos subtestes de processamento rápido.",
  },
];

export const RAVLT_FORM: RavltForm = "full_form";

export const RAVLT_FORMS: Array<{ value: RavltForm; label: string }> = [
  { value: "full_form", label: "Correção completa — RAVLT" },
];

export const RAVLT_DERIVED_INDICATORS: Array<{
  code: "total" | "alt" | "ve" | "ip" | "ir";
  label: string;
  fullName: string;
}> = [
  { code: "total", label: "Total", fullName: "Escore total — memória episódica imediata" },
  { code: "alt", label: "ALT", fullName: "Aprendizagem ao longo das tentativas" },
  { code: "ve", label: "VE", fullName: "Velocidade de esquecimento" },
  { code: "ip", label: "IP", fullName: "Interferência proativa" },
  { code: "ir", label: "IR", fullName: "Interferência retroativa" },
];

export const RAVLT_STATUS_LABELS: Record<RavltIndicatorStatus, string> = {
  ok: "Disponível",
  not_calculable: "Não calculável",
  norm_unavailable: "Sem percentil",
};

export type RavltScoreField = "a1" | "a2" | "a3" | "a4" | "a5" | "b1" | "a6" | "a7" | "r";

export type RavltScoreGroup = "learning" | "interference" | "recognition";

export interface RavltScoreFieldDefinition {
  field: RavltScoreField;
  label: string;
  shortLabel: string;
  group: RavltScoreGroup;
  min: number;
  max: number;
  hint: string;
}

export const RAVLT_SCORE_FIELDS: RavltScoreFieldDefinition[] = [
  {
    field: "a1",
    label: "A1 — 1ª tentativa da lista A",
    shortLabel: "A1",
    group: "learning",
    min: 0,
    max: 15,
    hint: "Acertos inteiros de 0 a 15.",
  },
  {
    field: "a2",
    label: "A2 — 2ª tentativa da lista A",
    shortLabel: "A2",
    group: "learning",
    min: 0,
    max: 15,
    hint: "Acertos inteiros de 0 a 15.",
  },
  {
    field: "a3",
    label: "A3 — 3ª tentativa da lista A",
    shortLabel: "A3",
    group: "learning",
    min: 0,
    max: 15,
    hint: "Acertos inteiros de 0 a 15.",
  },
  {
    field: "a4",
    label: "A4 — 4ª tentativa da lista A",
    shortLabel: "A4",
    group: "learning",
    min: 0,
    max: 15,
    hint: "Acertos inteiros de 0 a 15.",
  },
  {
    field: "a5",
    label: "A5 — 5ª tentativa da lista A",
    shortLabel: "A5",
    group: "learning",
    min: 0,
    max: 15,
    hint: "Acertos inteiros de 0 a 15.",
  },
  {
    field: "b1",
    label: "B1 — lista de interferência",
    shortLabel: "B1",
    group: "interference",
    min: 0,
    max: 15,
    hint: "Acertos inteiros de 0 a 15.",
  },
  {
    field: "a6",
    label: "A6 — evocação após interferência",
    shortLabel: "A6",
    group: "interference",
    min: 0,
    max: 15,
    hint: "Acertos inteiros de 0 a 15.",
  },
  {
    field: "a7",
    label: "A7 — evocação tardia",
    shortLabel: "A7",
    group: "interference",
    min: 0,
    max: 15,
    hint: "Acertos inteiros de 0 a 15.",
  },
  {
    field: "r",
    label: "R — reconhecimento (informado manualmente)",
    shortLabel: "R",
    group: "recognition",
    min: -50,
    max: 15,
    hint: "Escore de reconhecimento da planilha, inteiro de -50 a 15. O sistema não aplica a regra acertos − 35.",
  },
];

export interface RavltAgeBand {
  code: string;
  label: string;
  minAge: number;
  maxAge: number | null;
}

export const RAVLT_AGE_BANDS: RavltAgeBand[] = [
  { code: "06-08", label: "6 a 8 anos", minAge: 6, maxAge: 8 },
  { code: "09-11", label: "9 a 11 anos", minAge: 9, maxAge: 11 },
  { code: "12-14", label: "12 a 14 anos", minAge: 12, maxAge: 14 },
  { code: "15-17", label: "15 a 17 anos", minAge: 15, maxAge: 17 },
  { code: "18-20", label: "18 a 20 anos", minAge: 18, maxAge: 20 },
  { code: "21-30", label: "21 a 30 anos", minAge: 21, maxAge: 30 },
  { code: "31-40", label: "31 a 40 anos", minAge: 31, maxAge: 40 },
  { code: "41-50", label: "41 a 50 anos", minAge: 41, maxAge: 50 },
  { code: "51-60", label: "51 a 60 anos", minAge: 51, maxAge: 60 },
  { code: "61-70", label: "61 a 70 anos", minAge: 61, maxAge: 70 },
  { code: "71-79", label: "71 a 79 anos", minAge: 71, maxAge: 79 },
  { code: "80+", label: "80 anos ou mais", minAge: 80, maxAge: null },
];

export const RAVLT_CHART_GROUPS: Array<{
  key: string;
  label: string;
  codes: RavltIndicatorCode[];
}> = [
  {
    key: "learning",
    label: "Curva de aprendizagem e evocação",
    codes: ["a1", "a2", "a3", "a4", "a5", "b1", "a6", "a7", "r"],
  },
  {
    key: "derived",
    label: "Índices derivados",
    codes: ["alt", "ve", "ip", "ir"],
  },
];

export function assessmentFormLabel(form: string): string {
  return (
    VINELAND_FORMS.find((option) => option.value === form)?.label ??
    RIAS2_FORMS.find((option) => option.value === form)?.label ??
    RAVLT_FORMS.find((option) => option.value === form)?.label ??
    form
  );
}

export function ravltAgeBandForYears(ageYears: number | null): RavltAgeBand | null {
  if (ageYears === null || ageYears < 6) {
    return null;
  }
  return (
    RAVLT_AGE_BANDS.find(
      (band) => ageYears >= band.minAge && (band.maxAge === null || ageYears <= band.maxAge),
    ) ?? null
  );
}

export function rias2SubtestLabel(code: string): string {
  return RIAS2_SUBTESTS.find((item) => item.code === code)?.label ?? code;
}

export function rias2IndexLabel(code: string): string {
  return RIAS2_INDICES.find((item) => item.code === code)?.label ?? code;
}

export function rias2SubtestIncluded(
  code: Rias2SubtestCode,
  includeMemory: boolean,
  includeSpeeded: boolean,
): boolean {
  const definition = RIAS2_SUBTESTS.find((item) => item.code === code);
  if (!definition) {
    return false;
  }
  if (definition.block === "memory") {
    return includeMemory;
  }
  if (definition.block === "speeded") {
    return includeSpeeded;
  }
  return true;
}

export function rias2IndexIncluded(
  code: Rias2IndexCode,
  includeMemory: boolean,
  includeSpeeded: boolean,
): boolean {
  const definition = RIAS2_INDICES.find((item) => item.code === code);
  if (!definition) {
    return false;
  }
  if (definition.block === "memory") {
    return includeMemory;
  }
  if (definition.block === "speeded") {
    return includeSpeeded;
  }
  return definition.block === "core";
}

export function subdomainLabel(code: string): string {
  return VINELAND_SUBDOMAINS.find((item) => item.code === code)?.label ?? code;
}

export function domainLabel(code: string): string {
  return VINELAND_DOMAINS.find((item) => item.code === code)?.label ?? code;
}

export interface StandardScoreDraft {
  standardScore: string;
  percentile: string;
  ciLevel: string;
  ciLower: string;
  ciUpper: string;
}

export interface SubdomainDraft {
  code: VinelandSubdomainCode;
  rawScore: string;
  vScale: string;
  itemInput: string;
  ageEquivalent: string;
  gsv: string;
}

export interface DomainDraft extends StandardScoreDraft {
  code: VinelandDomainCode;
}

export interface MaladaptiveDraft {
  internalizing: string;
  externalizing: string;
  criticalItems: string;
}

export interface VinelandSubmission {
  form: VinelandForm;
  instrumentVersion: string;
  respondent: string;
  applicationDate: string;
  subdomains: SubdomainDraft[];
  domains: DomainDraft[];
  abc: StandardScoreDraft;
  maladaptive: MaladaptiveDraft;
  interpretation: string;
}

export function emptyStandardScoreDraft(): StandardScoreDraft {
  return {
    standardScore: "",
    percentile: "",
    ciLevel: "",
    ciLower: "",
    ciUpper: "",
  };
}

export function createSubdomainDrafts(includeMotor = false): SubdomainDraft[] {
  return VINELAND_SUBDOMAINS.filter(
    (definition) => includeMotor || definition.domain !== "motor",
  ).map((definition) => ({
    code: definition.code,
    rawScore: "",
    vScale: "",
    itemInput: "",
    ageEquivalent: "",
    gsv: "",
  }));
}

export function createDomainDrafts(includeMotor = false): DomainDraft[] {
  return VINELAND_DOMAINS.filter((definition) => includeMotor || definition.code !== "motor").map(
    (definition) => ({
      code: definition.code,
      ...emptyStandardScoreDraft(),
    }),
  );
}

export interface ItemScoreTrace {
  basalStart: number;
  basalEnd: number;
  ceilingStart: number;
  ceilingEnd: number;
  rawScore: number;
}

export type ParsedItemScores = { ok: true; scores: number[] } | { ok: false; error: string };

export type InterviewScoreOutcome =
  { ok: true; trace: ItemScoreTrace } | { ok: false; error: string };

export function parseItemScores(input: string): ParsedItemScores {
  const trimmed = input.trim();
  if (!trimmed) {
    return { ok: false, error: "Informe as pontuações dos itens." };
  }

  const parts = trimmed.split(/[\s,;]+/);
  const scores: number[] = [];
  for (const part of parts) {
    if (!/^[0-2]$/.test(part)) {
      return {
        ok: false,
        error: "Use apenas 0, 1 ou 2, separados por espaço ou vírgula.",
      };
    }
    scores.push(Number(part));
  }
  return { ok: true, scores };
}

function consecutiveRuns(scores: number[], target: number): Array<[number, number]> {
  const runs: Array<[number, number]> = [];
  let start: number | null = null;

  scores.forEach((value, index) => {
    if (value === target) {
      if (start === null) {
        start = index;
      }
      return;
    }
    if (start !== null) {
      if (index - start >= 4) {
        runs.push([start, index - 1]);
      }
      start = null;
    }
  });

  if (start !== null && scores.length - start >= 4) {
    runs.push([start, scores.length - 1]);
  }

  return runs;
}

export function scoreInterviewItems(scores: number[]): InterviewScoreOutcome {
  if (scores.length === 0) {
    return { ok: false, error: "Informe as pontuações dos itens." };
  }
  if (scores.some((value) => value !== 0 && value !== 1 && value !== 2)) {
    return { ok: false, error: "As pontuações dos itens devem ser 0, 1 ou 2." };
  }

  const basalRuns = consecutiveRuns(scores, 2);
  const ceilingRuns = consecutiveRuns(scores, 0);

  if (basalRuns.length === 0) {
    return {
      ok: false,
      error: "Base não identificada: são necessários quatro ou mais itens consecutivos com 2.",
    };
  }
  if (ceilingRuns.length === 0) {
    return {
      ok: false,
      error: "Teto não identificado: são necessários quatro ou mais itens consecutivos com 0.",
    };
  }

  const [basalStart, basalEnd] = basalRuns[basalRuns.length - 1];
  const [ceilingStart, ceilingEnd] = ceilingRuns[0];

  if (ceilingStart <= basalEnd) {
    return { ok: false, error: "O teto deve ocorrer depois da base na sequência informada." };
  }

  const rawScore =
    basalStart * 2 +
    scores.slice(basalStart, ceilingEnd + 1).reduce((sum, value) => sum + value, 0);

  return {
    ok: true,
    trace: {
      basalStart: basalStart + 1,
      basalEnd: basalEnd + 1,
      ceilingStart: ceilingStart + 1,
      ceilingEnd: ceilingEnd + 1,
      rawScore,
    },
  };
}

interface IsoDateParts {
  year: number;
  month: number;
  day: number;
}

function parseIsoDate(value: string): IsoDateParts | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) {
    return null;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));

  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return { year, month, day };
}

function compareDateParts(left: IsoDateParts, right: IsoDateParts): number {
  return left.year - right.year || left.month - right.month || left.day - right.day;
}

function applicationAgeInMonths(birthDate: string, applicationDate: string): number | null {
  const birth = parseIsoDate(birthDate);
  const application = parseIsoDate(applicationDate);
  if (!birth || !application || compareDateParts(application, birth) < 0) {
    return null;
  }

  let totalMonths = (application.year - birth.year) * 12 + (application.month - birth.month);
  if (application.day < birth.day) {
    totalMonths -= 1;
  }
  return Math.max(totalMonths, 0);
}

export function applicationAgeLabel(birthDate: string, applicationDate: string): string | null {
  const totalMonths = applicationAgeInMonths(birthDate, applicationDate);
  if (totalMonths === null) {
    return null;
  }

  const years = Math.floor(totalMonths / 12);
  const months = totalMonths % 12;
  if (years > 0 && months > 0) {
    return `${years} anos e ${months} meses`;
  }
  if (years > 0) {
    return `${years} anos`;
  }
  return `${months} meses`;
}

export function applicationAgeYears(birthDate: string, applicationDate: string): number | null {
  const totalMonths = applicationAgeInMonths(birthDate, applicationDate);
  return totalMonths === null ? null : Math.floor(totalMonths / 12);
}

function toInteger(value: string): number {
  return Number.parseInt(value.trim(), 10);
}

function optionalInteger(value: string): number | null {
  const trimmed = value.trim();
  return trimmed ? Number.parseInt(trimmed, 10) : null;
}

function optionalDecimal(value: string): number | null {
  const trimmed = value.trim().replace(",", ".");
  return trimmed ? Number(trimmed) : null;
}

function optionalText(value: string): string | null {
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function buildStandardScore(draft: StandardScoreDraft): AssessmentStandardScore {
  return {
    standard_score: toInteger(draft.standardScore),
    percentile: optionalDecimal(draft.percentile),
    ci_level: optionalInteger(draft.ciLevel),
    ci_lower: optionalInteger(draft.ciLower),
    ci_upper: optionalInteger(draft.ciUpper),
  };
}

export interface Rias2SubtestDraft {
  code: Rias2SubtestCode;
  rawScore: string;
  tScore: string;
}

export interface Rias2IndexDraft extends StandardScoreDraft {
  code: Rias2IndexCode;
}

export interface Rias2Submission {
  form: Rias2Form;
  instrumentVersion: string;
  respondent: string;
  applicationDate: string;
  includeMemory: boolean;
  includeSpeeded: boolean;
  subtests: Rias2SubtestDraft[];
  indexes: Rias2IndexDraft[];
  interpretation: string;
}

export function createRias2SubtestDrafts(): Rias2SubtestDraft[] {
  return RIAS2_SUBTESTS.map((definition) => ({
    code: definition.code,
    rawScore: "",
    tScore: "",
  }));
}

export function createRias2IndexDrafts(): Rias2IndexDraft[] {
  return RIAS2_INDICES.map((definition) => ({
    code: definition.code,
    ...emptyStandardScoreDraft(),
  }));
}

export function buildAssessmentContent(
  submission: VinelandSubmission,
): VinelandAssessmentContentInput {
  const subdomains: VinelandAssessmentContentInput["subdomains"] = isDomainLevelForm(
    submission.form,
  )
    ? []
    : submission.subdomains.map((draft) => {
        const trimmedItems = draft.itemInput.trim();
        if (!trimmedItems) {
          return {
            code: draft.code,
            raw_score: toInteger(draft.rawScore),
            v_scale: toInteger(draft.vScale),
            scoring_method: "manual" as const,
            item_scores: [],
            age_equivalent: optionalText(draft.ageEquivalent),
            gsv: optionalInteger(draft.gsv),
          };
        }

        const parsed = parseItemScores(trimmedItems);
        if (!parsed.ok) {
          throw new Error(parsed.error);
        }
        const scored = scoreInterviewItems(parsed.scores);
        if (!scored.ok) {
          throw new Error(scored.error);
        }

        return {
          code: draft.code,
          raw_score: scored.trace.rawScore,
          v_scale: toInteger(draft.vScale),
          scoring_method: "items" as const,
          item_scores: parsed.scores,
          age_equivalent: optionalText(draft.ageEquivalent),
          gsv: optionalInteger(draft.gsv),
        };
      });

  return {
    instrument_code: "vineland3",
    form: submission.form,
    instrument_version: submission.instrumentVersion.trim(),
    respondent: submission.respondent.trim(),
    application_date: submission.applicationDate,
    subdomains,
    domains: submission.domains.map((draft): AssessmentDomainScore => ({
      code: draft.code,
      ...buildStandardScore(draft),
    })),
    abc: buildStandardScore(submission.abc),
    maladaptive: {
      internalizing_v: optionalInteger(submission.maladaptive.internalizing),
      externalizing_v: optionalInteger(submission.maladaptive.externalizing),
      critical_items: submission.maladaptive.criticalItems.trim(),
    },
    interpretation: submission.interpretation.trim(),
    conversion_verified: true,
  };
}

export function buildRias2AssessmentContent(
  submission: Rias2Submission,
): Rias2AssessmentContentInput {
  const subtests = submission.subtests
    .filter((draft) =>
      rias2SubtestIncluded(draft.code, submission.includeMemory, submission.includeSpeeded),
    )
    .map((draft): Rias2SubtestScore => ({
      code: draft.code,
      raw_score: toInteger(draft.rawScore),
      t_score: toInteger(draft.tScore),
    }));

  const indexes = submission.indexes
    .filter((draft) =>
      rias2IndexIncluded(draft.code, submission.includeMemory, submission.includeSpeeded),
    )
    .map((draft): Rias2IndexScore => ({
      code: draft.code,
      ...buildStandardScore(draft),
    }));

  return {
    instrument_code: "rias2",
    form: submission.form,
    instrument_version: submission.instrumentVersion.trim(),
    respondent: submission.respondent.trim(),
    application_date: submission.applicationDate,
    subtests,
    indexes,
    interpretation: submission.interpretation.trim(),
    conversion_verified: true,
  };
}

export interface RavltScoresDraft {
  a1: string;
  a2: string;
  a3: string;
  a4: string;
  a5: string;
  b1: string;
  a6: string;
  a7: string;
  r: string;
  recognitionHits: string;
}

export interface RavltSubmission {
  form: RavltForm;
  instrumentVersion: string;
  respondent: string;
  applicationDate: string;
  scores: RavltScoresDraft;
  interpretation: string;
}

export function createRavltScoresDraft(): RavltScoresDraft {
  return {
    a1: "",
    a2: "",
    a3: "",
    a4: "",
    a5: "",
    b1: "",
    a6: "",
    a7: "",
    r: "",
    recognitionHits: "",
  };
}

export function buildRavltAssessmentContent(
  submission: RavltSubmission,
): RavltAssessmentContentInput {
  const scores: RavltScores = {
    a1: toInteger(submission.scores.a1),
    a2: toInteger(submission.scores.a2),
    a3: toInteger(submission.scores.a3),
    a4: toInteger(submission.scores.a4),
    a5: toInteger(submission.scores.a5),
    b1: toInteger(submission.scores.b1),
    a6: toInteger(submission.scores.a6),
    a7: toInteger(submission.scores.a7),
    r: toInteger(submission.scores.r),
    recognition_hits: optionalInteger(submission.scores.recognitionHits),
  };

  return {
    instrument_code: "ravlt",
    form: submission.form,
    instrument_version: submission.instrumentVersion.trim(),
    respondent: submission.respondent.trim(),
    application_date: submission.applicationDate,
    scores,
    interpretation: submission.interpretation.trim(),
    conversion_verified: true,
  };
}
