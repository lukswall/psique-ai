import { describe, expect, it } from "vitest";

import {
  ASSESSMENT_CATEGORIES,
  ASSESSMENT_INSTRUMENTS,
  ASSESSMENT_NEW_PATHS,
  RAVLT_AGE_BANDS,
  RAVLT_CHART_GROUPS,
  RAVLT_DERIVED_INDICATORS,
  RAVLT_FORMS,
  RAVLT_SCORE_FIELDS,
  RAVLT_STATUS_LABELS,
  RIAS2_FORMS,
  RIAS2_INDICES,
  RIAS2_SUBTESTS,
  RIAS2_SUBTEST_BLOCKS,
  VINELAND_FORMS,
  applicationAgeLabel,
  applicationAgeYears,
  assessmentFormLabel,
  assessmentStatusLabel,
  buildAssessmentContent,
  buildRavltAssessmentContent,
  buildRias2AssessmentContent,
  createDomainDrafts,
  createRavltScoresDraft,
  createRias2IndexDrafts,
  createRias2SubtestDrafts,
  createSubdomainDrafts,
  domainLabel,
  emptyStandardScoreDraft,
  isDomainLevelForm,
  parseItemScores,
  ravltAgeBandForYears,
  rias2IndexIncluded,
  rias2IndexLabel,
  rias2SubtestIncluded,
  rias2SubtestLabel,
  scoreInterviewItems,
  subdomainLabel,
  type RavltSubmission,
  type Rias2Submission,
  type VinelandSubmission,
} from "@/lib/assessments";

function submission(overrides: Partial<VinelandSubmission> = {}): VinelandSubmission {
  return {
    form: "interview_comprehensive",
    instrumentVersion: "Adaptação brasileira",
    respondent: "Cuidador sintético",
    applicationDate: "2026-12-10",
    subdomains: createSubdomainDrafts(false).map((draft, index) => ({
      ...draft,
      rawScore: String(10 + index),
      vScale: "10",
    })),
    domains: createDomainDrafts(false).map((draft) => ({
      ...draft,
      standardScore: "90",
    })),
    abc: { ...emptyStandardScoreDraft(), standardScore: "88" },
    maladaptive: { internalizing: "", externalizing: "", criticalItems: "" },
    interpretation: "",
    ...overrides,
  };
}

describe("catálogo de testes", () => {
  it("lista o Vineland-3 como teste de neuropsicologia disponível", () => {
    const vineland = ASSESSMENT_INSTRUMENTS.find((instrument) => instrument.slug === "vineland");
    const neuropsychology = ASSESSMENT_CATEGORIES.find(
      (category) => category.slug === "neuropsychology",
    );

    expect(vineland).toMatchObject({
      name: "Vineland-3",
      category: "neuropsychology",
      status: "available",
    });
    expect(neuropsychology?.label).toBe("Neuropsicologia");
  });

  it("lista o RIAS-2 como teste de neuropsicologia disponível", () => {
    const rias2 = ASSESSMENT_INSTRUMENTS.find((instrument) => instrument.slug === "rias2");

    expect(rias2).toMatchObject({
      name: "RIAS-2",
      category: "neuropsychology",
      status: "available",
    });
    expect(ASSESSMENT_NEW_PATHS).toEqual({
      vineland3: "/app/assessments/vineland/new",
      rias2: "/app/assessments/rias2/new",
      ravlt: "/app/assessments/ravlt/new",
    });
  });

  it("lista o RAVLT como teste de neuropsicologia disponível", () => {
    const ravlt = ASSESSMENT_INSTRUMENTS.find((instrument) => instrument.slug === "ravlt");

    expect(ravlt).toMatchObject({
      name: "RAVLT",
      category: "neuropsychology",
      status: "available",
    });
  });

  it("mantém slugs únicos", () => {
    const slugs = ASSESSMENT_INSTRUMENTS.map((instrument) => instrument.slug);

    expect(new Set(slugs).size).toBe(slugs.length);
  });

  it("traduz o status do instrumento", () => {
    expect(assessmentStatusLabel("available")).toBe("Disponível");
    expect(assessmentStatusLabel("rules_pending")).toBe("Regras pendentes");
  });
});

describe("metadados do Vineland-3", () => {
  it("traduz formulários, subdomínios e domínios", () => {
    expect(assessmentFormLabel("interview_comprehensive")).toBe("Entrevista — abrangente");
    expect(assessmentFormLabel("custom")).toBe("custom");
    expect(subdomainLabel("communication_receptive")).toBe("Comunicação receptiva");
    expect(subdomainLabel("unknown")).toBe("unknown");
    expect(domainLabel("daily_living")).toBe("Atividades de vida diária");
    expect(domainLabel("unknown")).toBe("unknown");
    expect(VINELAND_FORMS).toHaveLength(6);
  });

  it("cria rascunhos com e sem habilidades motoras", () => {
    expect(createSubdomainDrafts(false)).toHaveLength(9);
    expect(createSubdomainDrafts(true)).toHaveLength(11);
    expect(createDomainDrafts(false).map((item) => item.code)).toEqual([
      "communication",
      "daily_living",
      "socialization",
    ]);
    expect(createDomainDrafts(true).map((item) => item.code)).toContain("motor");
  });

  it("identifica formulários de domínios", () => {
    expect(isDomainLevelForm("interview_domains")).toBe(true);
    expect(isDomainLevelForm("parent_caregiver_domains")).toBe(true);
    expect(isDomainLevelForm("teacher_domains")).toBe(true);
    expect(isDomainLevelForm("interview_comprehensive")).toBe(false);
    expect(isDomainLevelForm("teacher_comprehensive")).toBe(false);
  });
});

function rias2Submission(overrides: Partial<Rias2Submission> = {}): Rias2Submission {
  return {
    form: "full_battery",
    instrumentVersion: " Edição licenciada 2015 ",
    respondent: " Psicóloga aplicadora ",
    applicationDate: "2026-12-10",
    includeMemory: false,
    includeSpeeded: false,
    subtests: createRias2SubtestDrafts().map((draft, index) => ({
      ...draft,
      rawScore: String(10 + index),
      tScore: "50",
    })),
    indexes: createRias2IndexDrafts().map((draft) => ({
      ...draft,
      standardScore: "100",
    })),
    interpretation: " Interpretação sintética do RIAS-2. ",
    ...overrides,
  };
}

describe("metadados do RIAS-2", () => {
  it("traduz formulários, subtestes e índices", () => {
    expect(assessmentFormLabel("full_battery")).toBe("Bateria principal — RIAS-2");
    expect(RIAS2_FORMS).toHaveLength(1);
    expect(RIAS2_SUBTESTS).toHaveLength(8);
    expect(RIAS2_INDICES).toHaveLength(5);
    expect(RIAS2_SUBTEST_BLOCKS).toHaveLength(4);
    expect(rias2SubtestLabel("guess_what")).toContain("Guess What");
    expect(rias2SubtestLabel("unknown")).toBe("unknown");
    expect(rias2IndexLabel("cix")).toContain("Índice de Inteligência Composto");
    expect(rias2IndexLabel("unknown")).toBe("unknown");
  });

  it("cria rascunhos e controla blocos opcionais", () => {
    expect(createRias2SubtestDrafts().map((item) => item.code)).toEqual(
      RIAS2_SUBTESTS.map((item) => item.code),
    );
    expect(createRias2IndexDrafts().map((item) => item.code)).toEqual([
      "cix",
      "vix",
      "nix",
      "cmx",
      "spi",
    ]);

    expect(rias2SubtestIncluded("verbal_reasoning", false, false)).toBe(true);
    expect(rias2SubtestIncluded("verbal_memory", false, false)).toBe(false);
    expect(rias2SubtestIncluded("verbal_memory", true, false)).toBe(true);
    expect(rias2SubtestIncluded("speeded_processing_verbal", false, false)).toBe(false);
    expect(rias2SubtestIncluded("speeded_processing_verbal", false, true)).toBe(true);
    expect(rias2IndexIncluded("cix", false, false)).toBe(true);
    expect(rias2IndexIncluded("cmx", false, false)).toBe(false);
    expect(rias2IndexIncluded("cmx", true, false)).toBe(true);
    expect(rias2IndexIncluded("spi", false, false)).toBe(false);
    expect(rias2IndexIncluded("spi", false, true)).toBe(true);
  });
});

describe("montagem do conteúdo do RIAS-2", () => {
  it("monta a bateria principal com quatro subtestes e três índices", () => {
    const content = buildRias2AssessmentContent(rias2Submission());

    expect(content.instrument_code).toBe("rias2");
    expect(content.form).toBe("full_battery");
    expect(content.instrument_version).toBe("Edição licenciada 2015");
    expect(content.respondent).toBe("Psicóloga aplicadora");
    expect(content.interpretation).toBe("Interpretação sintética do RIAS-2.");
    expect(content.conversion_verified).toBe(true);
    expect(content.subtests).toEqual([
      { code: "verbal_reasoning", raw_score: 10, t_score: 50 },
      { code: "guess_what", raw_score: 11, t_score: 50 },
      { code: "odd_item_out", raw_score: 12, t_score: 50 },
      { code: "what_is_missing", raw_score: 13, t_score: 50 },
    ]);
    expect(content.indexes).toHaveLength(3);
    expect(content.indexes[0]).toEqual({
      code: "cix",
      standard_score: 100,
      percentile: null,
      ci_level: null,
      ci_lower: null,
      ci_upper: null,
    });
  });

  it("inclui subtestes e índices opcionais e converte campos", () => {
    const base = rias2Submission({ includeMemory: true, includeSpeeded: true });
    const subtests = base.subtests.map((draft, index) =>
      index === 4 ? { ...draft, rawScore: " 7 " } : draft,
    );
    const indexes = base.indexes.map((draft) => {
      if (draft.code === "vix") {
        return {
          ...draft,
          standardScore: "98",
          percentile: "45",
          ciLevel: "90",
          ciLower: "90",
          ciUpper: "106",
        };
      }
      if (draft.code === "spi") {
        return { ...draft, standardScore: "105", percentile: "63,5" };
      }
      return draft;
    });

    const content = buildRias2AssessmentContent({
      ...base,
      subtests,
      indexes,
    });

    expect(content.subtests).toHaveLength(8);
    expect(content.subtests[4]).toEqual({
      code: "verbal_memory",
      raw_score: 7,
      t_score: 50,
    });
    expect(content.indexes).toHaveLength(5);
    expect(content.indexes[1]).toMatchObject({
      code: "vix",
      standard_score: 98,
      percentile: 45,
      ci_level: 90,
      ci_lower: 90,
      ci_upper: 106,
    });
    expect(content.indexes[4]).toMatchObject({
      code: "spi",
      standard_score: 105,
      percentile: 63.5,
    });
  });
});

describe("metadados do RAVLT", () => {
  it("traduz formulário, faixas etárias, campos e grupos do gráfico", () => {
    expect(assessmentFormLabel("full_form")).toBe("Correção completa — RAVLT");
    expect(RAVLT_FORMS).toHaveLength(1);
    expect(RAVLT_SCORE_FIELDS).toHaveLength(9);
    expect(RAVLT_AGE_BANDS).toHaveLength(12);
    expect(ravltAgeBandForYears(5)).toBeNull();
    expect(ravltAgeBandForYears(6)?.code).toBe("06-08");
    expect(ravltAgeBandForYears(8)?.code).toBe("06-08");
    expect(ravltAgeBandForYears(9)?.code).toBe("09-11");
    expect(ravltAgeBandForYears(79)?.code).toBe("71-79");
    expect(ravltAgeBandForYears(80)?.code).toBe("80+");
    expect(RAVLT_CHART_GROUPS.flatMap((group) => group.codes)).toHaveLength(13);
    expect(RAVLT_DERIVED_INDICATORS).toHaveLength(5);
    expect(RAVLT_DERIVED_INDICATORS.find((item) => item.code === "alt")).toEqual({
      code: "alt",
      label: "ALT",
      fullName: "Aprendizagem ao longo das tentativas",
    });
    expect(RAVLT_STATUS_LABELS).toEqual({
      ok: "Disponível",
      not_calculable: "Não calculável",
      norm_unavailable: "Sem percentil",
    });
  });
});

function ravltSubmission(overrides: Partial<RavltSubmission> = {}): RavltSubmission {
  return {
    form: "full_form",
    instrumentVersion: " Planilha licenciada 2026-12-14 ",
    respondent: " Psicólogo aplicador ",
    applicationDate: "2026-12-10",
    scores: {
      ...createRavltScoresDraft(),
      a1: "5",
      a2: "7",
      a3: "9",
      a4: "11",
      a5: "12",
      b1: "5",
      a6: "10",
      a7: "9",
      r: "13",
      recognitionHits: " 48 ",
    },
    interpretation: " Interpretação sintética do RAVLT. ",
    ...overrides,
  };
}

describe("montagem do conteúdo do RAVLT", () => {
  it("converte os escores e os campos de identificação", () => {
    const content = buildRavltAssessmentContent(ravltSubmission());

    expect(content.instrument_code).toBe("ravlt");
    expect(content.form).toBe("full_form");
    expect(content.instrument_version).toBe("Planilha licenciada 2026-12-14");
    expect(content.respondent).toBe("Psicólogo aplicador");
    expect(content.application_date).toBe("2026-12-10");
    expect(content.interpretation).toBe("Interpretação sintética do RAVLT.");
    expect(content.conversion_verified).toBe(true);
    expect(content.scores).toEqual({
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
    });
  });

  it("aceita R negativo e deixa os acertos de reconhecimento opcionais", () => {
    const content = buildRavltAssessmentContent(
      ravltSubmission({
        scores: {
          ...ravltSubmission().scores,
          r: "-10",
          recognitionHits: "",
        },
      }),
    );

    expect(content.scores.r).toBe(-10);
    expect(content.scores.recognition_hits).toBeNull();
  });
});

describe("sequência de itens", () => {
  it("interpreta pontuações separadas por espaço, vírgula ou ponto e vírgula", () => {
    expect(parseItemScores("2 2,2;2 0 0 0 0")).toEqual({
      ok: true,
      scores: [2, 2, 2, 2, 0, 0, 0, 0],
    });
  });

  it("rejeita sequência vazia ou com valores fora de 0 a 2", () => {
    expect(parseItemScores("   ")).toEqual({
      ok: false,
      error: "Informe as pontuações dos itens.",
    });
    expect(parseItemScores("2 2 3 2")).toMatchObject({
      ok: false,
      error: expect.stringContaining("0, 1 ou 2"),
    });
  });

  it("usa a última base e o primeiro teto", () => {
    const outcome = scoreInterviewItems([2, 2, 2, 2, 1, 2, 2, 2, 2, 0, 0, 0, 0, 1, 1]);

    expect(outcome).toEqual({
      ok: true,
      trace: {
        basalStart: 6,
        basalEnd: 9,
        ceilingStart: 10,
        ceilingEnd: 13,
        rawScore: 18,
      },
    });
  });

  it("pontua itens anteriores à base com 2", () => {
    const outcome = scoreInterviewItems([1, 1, 2, 2, 2, 2, 1, 0, 0, 0, 0]);

    expect(outcome).toEqual({
      ok: true,
      trace: {
        basalStart: 3,
        basalEnd: 6,
        ceilingStart: 8,
        ceilingEnd: 11,
        rawScore: 13,
      },
    });
  });

  it("rejeita sequências sem base, sem teto ou invertidas", () => {
    expect(scoreInterviewItems([2, 2, 1])).toMatchObject({
      ok: false,
      error: expect.stringContaining("Base não identificada"),
    });
    expect(scoreInterviewItems([2, 2, 2, 2, 0, 0, 1])).toMatchObject({
      ok: false,
      error: expect.stringContaining("Teto não identificado"),
    });
    expect(scoreInterviewItems([0, 0, 0, 0, 2, 2, 2, 2])).toMatchObject({
      ok: false,
      error: expect.stringContaining("teto deve ocorrer depois da base"),
    });
  });

  it("rejeita sequência vazia no cálculo", () => {
    expect(scoreInterviewItems([])).toMatchObject({
      ok: false,
      error: "Informe as pontuações dos itens.",
    });
  });
});

describe("idade na aplicação", () => {
  it("calcula anos e meses", () => {
    expect(applicationAgeLabel("2018-09-15", "2026-12-10")).toBe("8 anos e 2 meses");
    expect(applicationAgeYears("2018-09-15", "2026-12-10")).toBe(8);
  });

  it("calcula anos exatos e meses isolados", () => {
    expect(applicationAgeLabel("2018-12-10", "2026-12-10")).toBe("8 anos");
    expect(applicationAgeLabel("2026-09-10", "2026-12-10")).toBe("3 meses");
    expect(applicationAgeYears("2026-09-10", "2026-12-10")).toBe(0);
  });

  it("rejeita datas inválidas ou anteriores ao nascimento", () => {
    expect(applicationAgeLabel("2018-09-15", "2026-02-30")).toBeNull();
    expect(applicationAgeLabel("2026-01-01", "2025-12-31")).toBeNull();
    expect(applicationAgeLabel("data", "2026-12-10")).toBeNull();
    expect(applicationAgeYears("2026-01-01", "2025-12-31")).toBeNull();
  });
});

describe("montagem do conteúdo da correção", () => {
  it("converte escores manuais e campos opcionais", () => {
    const content = buildAssessmentContent(submission());

    expect(content.instrument_code).toBe("vineland3");
    expect(content.form).toBe("interview_comprehensive");
    expect(content.instrument_version).toBe("Adaptação brasileira");
    expect(content.respondent).toBe("Cuidador sintético");
    expect(content.subdomains).toHaveLength(9);
    expect(content.subdomains[0]).toMatchObject({
      code: "communication_receptive",
      raw_score: 10,
      v_scale: 10,
      scoring_method: "manual",
      item_scores: [],
      age_equivalent: null,
      gsv: null,
    });
    expect(content.domains.map((item) => item.code)).toEqual([
      "communication",
      "daily_living",
      "socialization",
    ]);
    expect(content.abc.standard_score).toBe(88);
    expect(content.maladaptive).toEqual({
      internalizing_v: null,
      externalizing_v: null,
      critical_items: "",
    });
    expect(content.conversion_verified).toBe(true);
  });

  it("calcula o escore bruto a partir da sequência de itens", () => {
    const drafts = submission();
    const content = buildAssessmentContent({
      ...drafts,
      subdomains: drafts.subdomains.map((draft, index) =>
        index === 0
          ? {
              ...draft,
              rawScore: "999",
              itemInput: "1 1 2 2 2 2 1 0 0 0 0",
            }
          : draft,
      ),
    });

    expect(content.subdomains[0]).toMatchObject({
      raw_score: 13,
      scoring_method: "items",
      item_scores: [1, 1, 2, 2, 2, 2, 1, 0, 0, 0, 0],
    });
  });

  it("rejeita sequência inválida ao montar o conteúdo", () => {
    const drafts = submission();
    const invalid = {
      ...drafts,
      subdomains: drafts.subdomains.map((draft, index) =>
        index === 0 ? { ...draft, itemInput: "2 2 2 2" } : draft,
      ),
    };

    expect(() => buildAssessmentContent(invalid)).toThrow("Teto não identificado");
  });

  it("omite subdomínios em formulários de domínio", () => {
    const content = buildAssessmentContent(submission({ form: "teacher_domains" }));

    expect(content.subdomains).toEqual([]);
    expect(content.domains).toHaveLength(3);
    expect(content.abc.standard_score).toBe(88);
  });

  it("converte percentil, intervalo de confiança, GSV e mal-adaptativos", () => {
    const drafts = submission();
    const content = buildAssessmentContent({
      ...drafts,
      subdomains: drafts.subdomains.map((draft, index) =>
        index === 0 ? { ...draft, ageEquivalent: " 5 anos ", gsv: "12" } : draft,
      ),
      domains: drafts.domains.map((draft, index) =>
        index === 0
          ? {
              ...draft,
              percentile: "25",
              ciLevel: "90",
              ciLower: "80",
              ciUpper: "100",
            }
          : draft,
      ),
      abc: {
        ...drafts.abc,
        percentile: "19,5",
        ciLevel: "90",
        ciLower: "80",
        ciUpper: "96",
      },
      maladaptive: {
        internalizing: "12",
        externalizing: "8",
        criticalItems: " Item crítico sintético. ",
      },
      interpretation: "  Interpretação sintética.  ",
    });

    expect(content.subdomains[0]).toMatchObject({
      age_equivalent: "5 anos",
      gsv: 12,
    });
    expect(content.domains[0]).toMatchObject({
      percentile: 25,
      ci_level: 90,
      ci_lower: 80,
      ci_upper: 100,
    });
    expect(content.abc.percentile).toBe(19.5);
    expect(content.maladaptive).toEqual({
      internalizing_v: 12,
      externalizing_v: 8,
      critical_items: "Item crítico sintético.",
    });
    expect(content.interpretation).toBe("Interpretação sintética.");
  });
});
