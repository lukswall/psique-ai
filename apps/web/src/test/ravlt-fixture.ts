import type {
  AssessmentDetail,
  RavltAssessmentContent,
  RavltIndicatorResult,
} from "@/lib/api/types";

function indicator(
  code: RavltIndicatorResult["code"],
  label: string,
  score: number | null,
  overrides: Partial<RavltIndicatorResult> = {},
): RavltIndicatorResult {
  return {
    code,
    label,
    full_name: null,
    cognitive_function: "Memória episódica verbal",
    score,
    percentile: "50",
    classification: "Médio",
    status: "ok",
    note: null,
    ...overrides,
  };
}

const indicators: RavltIndicatorResult[] = [
  indicator("a1", "A1", 5),
  indicator("a2", "A2", 7),
  indicator("a3", "A3", 9),
  indicator("a4", "A4", 11),
  indicator("a5", "A5", 12),
  indicator("b1", "B1", 5, {
    cognitive_function: "Lista de interferência (distrator)",
  }),
  indicator("a6", "A6", 10, {
    cognitive_function: "Memória episódica — evocação após interferência (retenção)",
  }),
  indicator("a7", "A7", 9, {
    cognitive_function: "Memória episódica — evocação tardia após 20 min (armazenamento)",
  }),
  indicator("r", "R", 13, {
    cognitive_function: "Memória episódica de reconhecimento após 20 min",
  }),
  indicator("total", "Total", 44, {
    full_name: "Escore total",
    cognitive_function: "Memória episódica imediata",
    percentile: ">50/<75",
  }),
  indicator("alt", "ALT", 19, {
    full_name: "Aprendizagem ao longo das tentativas",
    cognitive_function: "Capacidade de reter e recuperar conteúdo",
  }),
  indicator("ve", "VE", 0.9, {
    full_name: "Velocidade de esquecimento",
    cognitive_function: "Quanto conteúdo se mantém entre A6 e A7",
    percentile: null,
    classification: null,
    status: "norm_unavailable",
    note: "Sem percentil: célula vazia na tabela normativa desta faixa.",
  }),
  indicator("ip", "IP", null, {
    full_name: "Interferência proativa",
    cognitive_function: "Influência do conteúdo anterior sobre o novo",
    percentile: null,
    classification: null,
    status: "not_calculable",
    note: "A1 = 0: denominador zero.",
  }),
  indicator("ir", "IR", 10 / 12, {
    full_name: "Interferência retroativa",
    cognitive_function: "Influência do novo conteúdo sobre o anterior",
    percentile: "rótulo-sintético",
    classification: null,
    note: "Percentil rótulo-sintético sem classificação validada na tabela auxiliar.",
  }),
];

const chartReference: Array<[RavltIndicatorResult["code"], string, number, number]> = [
  ["a1", "A1", 1, 0],
  ["a2", "A2", 3, 2],
  ["a3", "A3", 5, 4],
  ["a4", "A4", 7, 6],
  ["a5", "A5", 9, 8],
  ["b1", "B1", 2, 1],
  ["a6", "A6", 4, 3],
  ["a7", "A7", 6, 5],
  ["r", "R", 8, 7],
  ["alt", "ALT", 10, 9],
  ["ve", "VE", 1.1, 1.0],
  ["ip", "IP", 1.3, 1.2],
  ["ir", "IR", 0.6, 0.5],
];

const content: RavltAssessmentContent = {
  instrument_code: "ravlt",
  form: "full_form",
  instrument_version: "Fixture sintética 2026",
  respondent: "Psicólogo sintético",
  application_date: "2026-12-10",
  scores: {
    a1: 5,
    a2: 7,
    a3: 9,
    a4: 11,
    a5: 12,
    b1: 5,
    a6: 10,
    a7: 9,
    r: 13,
    recognition_hits: 48,
  },
  interpretation: 'Interpretação sintética;\ncom quebra de linha e "aspas".',
  conversion_verified: true,
  age_at_application: "8 anos",
  age_years: 8,
  age_in_months: 98,
  age_band_code: "06-08",
  age_band_label: "6 a 8 anos",
  norm_version: "ravlt-fixture-sintetica-v1",
  norm_source: "Fixture sintética (sem dados normativos licenciados)",
  norms_checksum: "f".repeat(64),
  indicators,
  chart: {
    points: chartReference.map(([code, label, expected, minimum]) => ({
      code,
      label,
      expected,
      minimum,
    })),
    note: "Séries sintéticas apenas para teste; não representam tabelas normativas licenciadas.",
  },
  warnings: ['Aviso sintético; com ponto e vírgula e "aspas".', "Segundo aviso estrutural."],
};

export const ravltAssessment: AssessmentDetail = {
  id: "assessment-ravlt-1",
  patient_id: "patient-1",
  patient_name: "Paciente Sintético Alfa",
  instrument_code: "ravlt",
  instrument_name: "RAVLT",
  form: "full_form",
  application_date: "2026-12-10",
  age_at_application: "8 anos",
  primary_score: 44,
  primary_score_label: "Total (A1-A5)",
  created_at: "2026-12-10T12:00:00Z",
  instrument_version: "Fixture sintética 2026",
  respondent: "Psicólogo sintético",
  content,
  content_hash: "a".repeat(64),
};
