"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, ChevronLeft, ChevronRight, Loader2 } from "lucide-react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldHint } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { apiFromBrowser } from "@/lib/api/browser";
import { ApiError, validationMessages } from "@/lib/api/client";
import type {
  AssessmentCreatePayload,
  AssessmentDetail,
  Patient,
  Rias2Form,
  Rias2IndexCode,
  Rias2SubtestCode,
} from "@/lib/api/types";
import {
  RIAS2_FORMS,
  RIAS2_FORM,
  RIAS2_INDICES,
  RIAS2_SUBTEST_BLOCKS,
  RIAS2_SUBTESTS,
  applicationAgeLabel,
  assessmentFormLabel,
  buildRias2AssessmentContent,
  createRias2IndexDrafts,
  createRias2SubtestDrafts,
  rias2IndexIncluded,
  rias2SubtestIncluded,
  type Rias2IndexDraft,
  type Rias2SubtestDraft,
  type StandardScoreDraft,
} from "@/lib/assessments";
import { formatIsoDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { validateAssessmentDate } from "@/lib/validation/clinical";

interface Rias2AssessmentFormProps {
  organizationId: string;
  patients: Patient[];
  defaultPatientId?: string;
  today: string;
}

type StepKey = "identification" | "subtests" | "indexes" | "interpretation" | "review";

const STEPS: Array<{ key: StepKey; label: string; title: string; description: string }> = [
  {
    key: "identification",
    label: "Identificação",
    title: "Identificação da aplicação",
    description:
      "Vincule a correção ao paciente e registre a versão, o respondente e a data da aplicação.",
  },
  {
    key: "subtests",
    label: "Subtestes",
    title: "Escores brutos e escores T por subteste",
    description:
      "Transcreva os escores brutos e os escores T de cada subteste exatamente como nas tabelas normativas oficiais.",
  },
  {
    key: "indexes",
    label: "Índices",
    title: "Conversões dos índices",
    description:
      "Informe os escores padronizados dos índices CIX, VIX e NIX e, quando incluídos, CMX e SPI.",
  },
  {
    key: "interpretation",
    label: "Interpretação",
    title: "Interpretação do profissional",
    description: "Registre a leitura clínica autoral para esta aplicação.",
  },
  {
    key: "review",
    label: "Revisão",
    title: "Revisão e salvamento",
    description:
      "Confira os dados, confirme a conferência das tabelas oficiais e salve a correção vinculada ao paciente.",
  },
];

const LAST_STEP = STEPS.length - 1;

function parseInteger(value: string): number | null {
  const trimmed = value.trim();
  if (!/^\d+$/.test(trimmed)) {
    return null;
  }
  const parsed = Number(trimmed);
  return Number.isSafeInteger(parsed) ? parsed : null;
}

function parseDecimal(value: string): number | null {
  const trimmed = value.trim().replace(",", ".");
  if (!/^\d+(?:\.\d+)?$/.test(trimmed)) {
    return null;
  }
  return Number(trimmed);
}

function validateStandardScoreDraft(
  prefix: string,
  draft: StandardScoreDraft,
  label: string,
): Record<string, string> {
  const next: Record<string, string> = {};
  const standard = parseInteger(draft.standardScore);
  if (standard === null || standard < 20 || standard > 200) {
    next[`${prefix}_standard`] = `Informe o escore padrão de ${label} (20 a 200).`;
  }

  if (draft.percentile.trim()) {
    const percentile = parseDecimal(draft.percentile);
    if (percentile === null || percentile < 0 || percentile > 100) {
      next[`${prefix}_percentile`] = "O percentil deve estar entre 0 e 100.";
    }
  }

  const hasLower = Boolean(draft.ciLower.trim());
  const hasUpper = Boolean(draft.ciUpper.trim());
  if (hasLower !== hasUpper) {
    next[`${prefix}_ci`] = "Informe os dois limites do intervalo de confiança.";
  } else if (hasLower && hasUpper) {
    const lower = parseInteger(draft.ciLower);
    const upper = parseInteger(draft.ciUpper);
    if (lower === null || upper === null || lower < 0 || upper > 250) {
      next[`${prefix}_ci`] = "Use limites inteiros entre 0 e 250.";
    } else if (lower > upper) {
      next[`${prefix}_ci`] = "O limite inferior não pode ser maior que o superior.";
    } else if (standard !== null && (lower > standard || upper < standard)) {
      next[`${prefix}_ci`] = "O intervalo deve conter o escore padrão.";
    }
  }

  if (draft.ciLevel.trim() || hasLower || hasUpper) {
    const level = parseInteger(draft.ciLevel);
    const invalidLevel = level === null || level < 1 || level > 99;
    if (invalidLevel) {
      next[`${prefix}_ci_level`] = "Informe o nível do intervalo de confiança (1 a 99).";
    }
  }

  return next;
}

function standardScoreSummary(draft: StandardScoreDraft): string {
  const parts = [`Padrão ${draft.standardScore || "—"}`];
  if (draft.percentile.trim()) {
    parts.push(`percentil ${draft.percentile.trim()}`);
  }
  if (draft.ciLower.trim() && draft.ciUpper.trim()) {
    const level = draft.ciLevel.trim() ? ` ${draft.ciLevel.trim()}%` : "";
    parts.push(`IC${level}: ${draft.ciLower.trim()}–${draft.ciUpper.trim()}`);
  }
  return parts.join(" · ");
}

export function Rias2AssessmentForm({
  organizationId,
  patients,
  defaultPatientId,
  today,
}: Rias2AssessmentFormProps) {
  const router = useRouter();
  const initialPatientId =
    defaultPatientId && patients.some((patient) => patient.id === defaultPatientId)
      ? defaultPatientId
      : (patients[0]?.id ?? "");

  const [patientId, setPatientId] = useState(initialPatientId);
  const [form, setForm] = useState<Rias2Form>(RIAS2_FORM);
  const [instrumentVersion, setInstrumentVersion] = useState("");
  const [respondent, setRespondent] = useState("");
  const [applicationDate, setApplicationDate] = useState(today);
  const [includeMemory, setIncludeMemory] = useState(false);
  const [includeSpeeded, setIncludeSpeeded] = useState(false);
  const [subtests, setSubtests] = useState<Rias2SubtestDraft[]>(() => createRias2SubtestDrafts());
  const [indexes, setIndexes] = useState<Rias2IndexDraft[]>(() => createRias2IndexDrafts());
  const [interpretation, setInterpretation] = useState("");
  const [conversionVerified, setConversionVerified] = useState(false);

  const [step, setStep] = useState(0);
  const [furthestStep, setFurthestStep] = useState(0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [stepError, setStepError] = useState(false);
  const [pending, setPending] = useState(false);

  const headingRef = useRef<HTMLHeadingElement>(null);
  const hasMounted = useRef(false);

  useEffect(() => {
    if (!hasMounted.current) {
      hasMounted.current = true;
      return;
    }
    headingRef.current?.focus();
  }, [step]);

  const currentStep = STEPS[step];
  const selectedPatient = patients.find((patient) => patient.id === patientId);
  const ageLabel =
    selectedPatient && applicationDate
      ? applicationAgeLabel(selectedPatient.birth_date, applicationDate)
      : null;

  function updateSubtest(code: Rias2SubtestCode, patch: Partial<Rias2SubtestDraft>) {
    setSubtests((current) =>
      current.map((draft) => (draft.code === code ? { ...draft, ...patch } : draft)),
    );
  }

  function updateIndex(code: Rias2IndexCode, patch: Partial<Rias2IndexDraft>) {
    setIndexes((current) =>
      current.map((draft) => (draft.code === code ? { ...draft, ...patch } : draft)),
    );
  }

  function validateIdentification(): Record<string, string> {
    const next: Record<string, string> = {};
    if (!patientId) {
      next.patient_id = "Selecione o paciente que será vinculado à correção.";
    }
    if (instrumentVersion.trim().length < 2) {
      next.instrument_version = "Informe a versão ou adaptação do instrumento.";
    }
    if (respondent.trim().length < 2) {
      next.respondent = "Informe o respondente da aplicação.";
    }
    const dateError = validateAssessmentDate(applicationDate, selectedPatient?.birth_date);
    if (dateError) {
      next.application_date = dateError;
    }
    return next;
  }

  function validateSubtests(): Record<string, string> {
    const next: Record<string, string> = {};
    for (const draft of subtests) {
      if (!rias2SubtestIncluded(draft.code, includeMemory, includeSpeeded)) {
        continue;
      }
      const raw = parseInteger(draft.rawScore);
      if (raw === null || raw < 0 || raw > 999) {
        next[`raw_${draft.code}`] = "Informe o escore bruto entre 0 e 999.";
      }
      const tScore = parseInteger(draft.tScore);
      if (tScore === null || tScore < 1 || tScore > 99) {
        next[`t_${draft.code}`] = "Informe o escore T entre 1 e 99.";
      }
    }
    return next;
  }

  function validateIndexes(): Record<string, string> {
    const next: Record<string, string> = {};
    for (const definition of RIAS2_INDICES) {
      if (!rias2IndexIncluded(definition.code, includeMemory, includeSpeeded)) {
        continue;
      }
      const draft = indexes.find((item) => item.code === definition.code);
      if (!draft) {
        continue;
      }
      Object.assign(
        next,
        validateStandardScoreDraft(`index_${definition.code}`, draft, definition.shortLabel),
      );
    }
    return next;
  }

  function validateStep(key: StepKey): Record<string, string> {
    if (key === "identification") {
      return validateIdentification();
    }
    if (key === "subtests") {
      return validateSubtests();
    }
    if (key === "indexes") {
      return validateIndexes();
    }
    return {};
  }

  function validateAll(): Record<string, string> {
    return {
      ...validateIdentification(),
      ...validateSubtests(),
      ...validateIndexes(),
    };
  }

  function firstStepWithErrors(): number {
    const index = STEPS.findIndex(
      (item) => item.key !== "review" && Object.keys(validateStep(item.key)).length > 0,
    );
    return index === -1 ? step : index;
  }

  function goToStep(index: number) {
    if (index < 0 || index > LAST_STEP || index > furthestStep) {
      return;
    }
    setStep(index);
    setError(null);
    setStepError(false);
  }

  function handleNext() {
    setError(null);
    const nextErrors = validateStep(currentStep.key);
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      setStepError(true);
      return;
    }
    setErrors({});
    setStepError(false);
    const nextStep = Math.min(step + 1, LAST_STEP);
    setStep(nextStep);
    setFurthestStep((value) => Math.max(value, nextStep));
  }

  function handleBack() {
    setError(null);
    setStepError(false);
    setErrors({});
    setStep((value) => Math.max(0, value - 1));
  }

  async function submit() {
    setError(null);
    const nextErrors = validateAll();
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      setStepError(true);
      setStep(firstStepWithErrors());
      return;
    }
    if (!conversionVerified) {
      setErrors({ conversion_verified: "Confirme a conferência das conversões oficiais." });
      setStepError(true);
      return;
    }

    setErrors({});
    setStepError(false);
    setPending(true);
    try {
      const content = buildRias2AssessmentContent({
        form,
        instrumentVersion,
        respondent,
        applicationDate,
        includeMemory,
        includeSpeeded,
        subtests,
        indexes,
        interpretation,
      });
      const payload: AssessmentCreatePayload = { patient_id: patientId, content };
      const created = await apiFromBrowser<AssessmentDetail>(
        `/organizations/${organizationId}/assessments`,
        { method: "POST", body: payload },
      );
      router.push(`/app/assessments/${created.id}`);
      router.refresh();
    } catch (caught) {
      if (caught instanceof ApiError) {
        const messages = validationMessages(caught);
        setError(messages[0] ?? caught.message);
      } else {
        setError("Não foi possível salvar a correção. Revise os dados e tente novamente.");
      }
    } finally {
      setPending(false);
    }
  }

  async function handleFormSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (step < LAST_STEP) {
      handleNext();
      return;
    }
    await submit();
  }

  const progress = Math.round(((step + 1) / STEPS.length) * 100);
  const isReview = currentStep.key === "review";
  const includedSubtests = subtests.filter((draft) =>
    rias2SubtestIncluded(draft.code, includeMemory, includeSpeeded),
  );
  const includedIndexes = RIAS2_INDICES.filter((definition) =>
    rias2IndexIncluded(definition.code, includeMemory, includeSpeeded),
  ).map((definition) => ({
    definition,
    draft: indexes.find((item) => item.code === definition.code),
  }));

  return (
    <form className="space-y-6" onSubmit={handleFormSubmit} noValidate>
      <div className="space-y-4">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-medium">
              Etapa {step + 1} de {STEPS.length} · {currentStep.label}
            </p>
            <p className="text-xs text-muted-foreground">{progress}% concluído</p>
          </div>
          <div
            role="progressbar"
            aria-label="Progresso da correção"
            aria-valuemin={1}
            aria-valuemax={STEPS.length}
            aria-valuenow={step + 1}
            className="h-2 overflow-hidden rounded-full bg-muted"
          >
            <div
              className="h-full rounded-full bg-primary transition-[width]"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>

        <nav aria-label="Etapas da correção">
          <ol className="flex flex-wrap gap-2">
            {STEPS.map((item, index) => {
              const isCurrent = index === step;
              const isCompleted = index < furthestStep && !isCurrent;
              const canNavigate = index <= furthestStep;
              const chipClasses =
                "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors";

              if (isCurrent) {
                return (
                  <li key={item.key}>
                    <span
                      aria-current="step"
                      className={cn(
                        chipClasses,
                        "border-primary bg-primary text-primary-foreground",
                      )}
                    >
                      <span
                        aria-hidden="true"
                        className="flex size-4 items-center justify-center rounded-full bg-primary-foreground text-[10px] font-semibold text-primary"
                      >
                        {index + 1}
                      </span>
                      {item.label}
                    </span>
                  </li>
                );
              }

              if (!canNavigate) {
                return (
                  <li key={item.key}>
                    <span
                      className={cn(chipClasses, "border-border bg-muted text-muted-foreground")}
                    >
                      <span
                        aria-hidden="true"
                        className="flex size-4 items-center justify-center rounded-full bg-background text-[10px] font-semibold"
                      >
                        {index + 1}
                      </span>
                      {item.label}
                    </span>
                  </li>
                );
              }

              return (
                <li key={item.key}>
                  <button
                    type="button"
                    onClick={() => goToStep(index)}
                    className={cn(
                      chipClasses,
                      "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                      isCompleted
                        ? "border-primary/30 bg-primary/5 text-primary hover:bg-primary/10"
                        : "border-border bg-background text-foreground hover:bg-accent",
                    )}
                  >
                    {isCompleted ? (
                      <Check aria-hidden="true" className="size-3.5" />
                    ) : (
                      <span
                        aria-hidden="true"
                        className="flex size-4 items-center justify-center rounded-full bg-muted text-[10px] font-semibold text-muted-foreground"
                      >
                        {index + 1}
                      </span>
                    )}
                    {item.label}
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>
      </div>

      {error ? <Alert tone="error">{error}</Alert> : null}
      {stepError ? (
        <Alert tone="error">Revise os campos destacados desta etapa para continuar.</Alert>
      ) : null}

      <div className="space-y-5">
        <div className="space-y-1">
          <h2
            id="rias2-step-title"
            ref={headingRef}
            tabIndex={-1}
            className="text-lg font-semibold tracking-tight outline-none"
          >
            {currentStep.title}
          </h2>
          <p className="text-sm text-muted-foreground">{currentStep.description}</p>
        </div>

        {currentStep.key === "identification" ? (
          <div className="space-y-4">
            {patients.length === 0 ? (
              <Alert tone="info">
                <p>
                  Nenhum paciente cadastrado. Cadastre um paciente sintético para vincular a
                  correção.{" "}
                  <Link href="/app/patients/new" className="font-medium underline">
                    Cadastrar paciente
                  </Link>
                  .
                </p>
              </Alert>
            ) : null}

            <Field>
              <Label htmlFor="rias2-patient">Paciente</Label>
              <Select
                id="rias2-patient"
                name="patient_id"
                value={patientId}
                onChange={(event) => setPatientId(event.target.value)}
                aria-invalid={Boolean(errors.patient_id)}
                aria-describedby={errors.patient_id ? "rias2-patient-error" : undefined}
                required
              >
                {patients.length === 0 ? <option value="">Nenhum paciente</option> : null}
                {patients.map((patient) => (
                  <option key={patient.id} value={patient.id}>
                    {patient.full_name} — nascimento {formatIsoDate(patient.birth_date)}
                  </option>
                ))}
              </Select>
              <FieldError id="rias2-patient-error">{errors.patient_id}</FieldError>
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field>
                <Label htmlFor="rias2-form">Formulário</Label>
                <Select
                  id="rias2-form"
                  name="form"
                  value={form}
                  onChange={(event) => setForm(event.target.value as Rias2Form)}
                >
                  {RIAS2_FORMS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </Select>
                <FieldHint>Selecione os blocos opcionais na etapa de subtestes.</FieldHint>
              </Field>

              <Field>
                <Label htmlFor="rias2-date">Data da aplicação</Label>
                <Input
                  id="rias2-date"
                  name="application_date"
                  type="date"
                  value={applicationDate}
                  max={today}
                  onChange={(event) => setApplicationDate(event.target.value)}
                  aria-invalid={Boolean(errors.application_date)}
                  aria-describedby={errors.application_date ? "rias2-date-error" : "rias2-age-hint"}
                  required
                />
                <FieldError id="rias2-date-error">{errors.application_date}</FieldError>
                <FieldHint id="rias2-age-hint">
                  {ageLabel ? `Idade na aplicação: ${ageLabel}.` : "Selecione paciente e data."}
                </FieldHint>
              </Field>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field>
                <Label htmlFor="rias2-version">Versão ou adaptação</Label>
                <Input
                  id="rias2-version"
                  name="instrument_version"
                  value={instrumentVersion}
                  onChange={(event) => setInstrumentVersion(event.target.value)}
                  maxLength={120}
                  placeholder="Ex.: edição licenciada 2015"
                  aria-invalid={Boolean(errors.instrument_version)}
                  aria-describedby={errors.instrument_version ? "rias2-version-error" : undefined}
                  required
                />
                <FieldError id="rias2-version-error">{errors.instrument_version}</FieldError>
              </Field>

              <Field>
                <Label htmlFor="rias2-respondent">Respondente</Label>
                <Input
                  id="rias2-respondent"
                  name="respondent"
                  value={respondent}
                  onChange={(event) => setRespondent(event.target.value)}
                  maxLength={120}
                  placeholder="Ex.: psicólogo aplicador"
                  aria-invalid={Boolean(errors.respondent)}
                  aria-describedby={errors.respondent ? "rias2-respondent-error" : undefined}
                  required
                />
                <FieldError id="rias2-respondent-error">{errors.respondent}</FieldError>
              </Field>
            </div>
          </div>
        ) : null}

        {currentStep.key === "subtests" ? (
          <div className="space-y-4">
            <Alert tone="info">
              <p>
                Transcreva os escores brutos e os escores T exatamente como nas tabelas normativas
                oficiais da edição licenciada. O sistema não calcula escores T, percentis ou índices
                a partir de normas. Os subtestes de processamento rápido usam rótulos descritivos
                internos; confira os nomes oficiais no material licenciado.
              </p>
            </Alert>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="flex items-start gap-3 rounded-md border p-4">
                <input
                  type="checkbox"
                  id="rias2-include-memory"
                  className="mt-0.5 size-4 rounded"
                  checked={includeMemory}
                  onChange={(event) => setIncludeMemory(event.target.checked)}
                />
                <span>
                  <span className="block text-sm font-medium">
                    Incluir subtestes de memória (CMX)
                  </span>
                  <span className="block text-xs text-muted-foreground">
                    Inclui Verbal Memory, Nonverbal Memory e o índice CMX.
                  </span>
                </span>
              </label>
              <label className="flex items-start gap-3 rounded-md border p-4">
                <input
                  type="checkbox"
                  id="rias2-include-speeded"
                  className="mt-0.5 size-4 rounded"
                  checked={includeSpeeded}
                  onChange={(event) => setIncludeSpeeded(event.target.checked)}
                />
                <span>
                  <span className="block text-sm font-medium">
                    Incluir subtestes de processamento rápido (SPI)
                  </span>
                  <span className="block text-xs text-muted-foreground">
                    Inclui os dois subtestes de processamento rápido e o índice SPI.
                  </span>
                </span>
              </label>
            </div>

            {RIAS2_SUBTEST_BLOCKS.filter(
              (block) =>
                (block.key !== "memory" || includeMemory) &&
                (block.key !== "speeded" || includeSpeeded),
            ).map((block) => {
              const blockDrafts = RIAS2_SUBTESTS.filter(
                (definition) => definition.block === block.key,
              )
                .map((definition) => ({
                  definition,
                  draft: subtests.find((item) => item.code === definition.code),
                }))
                .filter(
                  (
                    item,
                  ): item is {
                    definition: (typeof RIAS2_SUBTESTS)[number];
                    draft: Rias2SubtestDraft;
                  } => Boolean(item.draft),
                );

              return (
                <section key={block.key} className="space-y-3" aria-label={block.label}>
                  <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                    {block.label}
                  </h3>
                  <div className="grid gap-3 lg:grid-cols-2">
                    {blockDrafts.map(({ definition, draft }) => (
                      <fieldset key={draft.code} className="space-y-3 rounded-md border p-4">
                        <legend className="px-1 text-sm font-medium">{definition.label}</legend>
                        <div className="grid gap-3 sm:grid-cols-2">
                          <Field>
                            <Label htmlFor={`rias2-raw-${draft.code}`}>Escore bruto</Label>
                            <Input
                              id={`rias2-raw-${draft.code}`}
                              name={`raw_${draft.code}`}
                              type="number"
                              inputMode="numeric"
                              min={0}
                              max={999}
                              value={draft.rawScore}
                              onChange={(event) =>
                                updateSubtest(draft.code, { rawScore: event.target.value })
                              }
                              aria-invalid={Boolean(errors[`raw_${draft.code}`])}
                              aria-describedby={
                                errors[`raw_${draft.code}`]
                                  ? `rias2-raw-${draft.code}-error`
                                  : undefined
                              }
                              required
                            />
                            <FieldError id={`rias2-raw-${draft.code}-error`}>
                              {errors[`raw_${draft.code}`]}
                            </FieldError>
                          </Field>

                          <Field>
                            <Label htmlFor={`rias2-t-${draft.code}`}>Escore T</Label>
                            <Input
                              id={`rias2-t-${draft.code}`}
                              name={`t_${draft.code}`}
                              type="number"
                              inputMode="numeric"
                              min={1}
                              max={99}
                              value={draft.tScore}
                              onChange={(event) =>
                                updateSubtest(draft.code, { tScore: event.target.value })
                              }
                              aria-invalid={Boolean(errors[`t_${draft.code}`])}
                              aria-describedby={
                                errors[`t_${draft.code}`]
                                  ? `rias2-t-${draft.code}-error`
                                  : undefined
                              }
                              required
                            />
                            <FieldError id={`rias2-t-${draft.code}-error`}>
                              {errors[`t_${draft.code}`]}
                            </FieldError>
                          </Field>
                        </div>
                      </fieldset>
                    ))}
                  </div>
                </section>
              );
            })}
          </div>
        ) : null}

        {currentStep.key === "indexes" ? (
          <div className="space-y-4">
            <Alert tone="info">
              <p>
                Transcreva os escores padronizados, percentis e intervalos de confiança exatamente
                como nas tabelas normativas oficiais. O CIX é o escore principal exibido no
                histórico da correção.
              </p>
            </Alert>

            <div className="grid gap-3">
              {includedIndexes.map(({ definition, draft }) => {
                if (!draft) {
                  return null;
                }
                const prefix = `index_${definition.code}`;
                return (
                  <fieldset key={definition.code} className="space-y-3 rounded-md border p-4">
                    <legend className="px-1 text-sm font-medium">{definition.label}</legend>
                    <p className="text-xs text-muted-foreground">{definition.description}</p>
                    <div className="grid gap-3 md:grid-cols-5">
                      <Field>
                        <Label htmlFor={`rias2-${prefix}-standard`}>Escore padrão</Label>
                        <Input
                          id={`rias2-${prefix}-standard`}
                          name={`${prefix}_standard`}
                          type="number"
                          inputMode="numeric"
                          min={20}
                          max={200}
                          value={draft.standardScore}
                          onChange={(event) =>
                            updateIndex(draft.code, { standardScore: event.target.value })
                          }
                          aria-invalid={Boolean(errors[`${prefix}_standard`])}
                          aria-describedby={
                            errors[`${prefix}_standard`]
                              ? `rias2-${prefix}-standard-error`
                              : undefined
                          }
                          required
                        />
                        <FieldError id={`rias2-${prefix}-standard-error`}>
                          {errors[`${prefix}_standard`]}
                        </FieldError>
                      </Field>

                      <Field>
                        <Label htmlFor={`rias2-${prefix}-percentile`}>Percentil (opcional)</Label>
                        <Input
                          id={`rias2-${prefix}-percentile`}
                          name={`${prefix}_percentile`}
                          type="number"
                          inputMode="decimal"
                          min={0}
                          max={100}
                          step="0.1"
                          value={draft.percentile}
                          onChange={(event) =>
                            updateIndex(draft.code, { percentile: event.target.value })
                          }
                          aria-invalid={Boolean(errors[`${prefix}_percentile`])}
                          aria-describedby={
                            errors[`${prefix}_percentile`]
                              ? `rias2-${prefix}-percentile-error`
                              : undefined
                          }
                        />
                        <FieldError id={`rias2-${prefix}-percentile-error`}>
                          {errors[`${prefix}_percentile`]}
                        </FieldError>
                      </Field>

                      <Field>
                        <Label htmlFor={`rias2-${prefix}-ci-level`}>Nível do IC (%)</Label>
                        <Input
                          id={`rias2-${prefix}-ci-level`}
                          name={`${prefix}_ci_level`}
                          type="number"
                          inputMode="numeric"
                          min={1}
                          max={99}
                          value={draft.ciLevel}
                          onChange={(event) =>
                            updateIndex(draft.code, { ciLevel: event.target.value })
                          }
                          aria-invalid={Boolean(errors[`${prefix}_ci_level`])}
                          aria-describedby={
                            errors[`${prefix}_ci_level`]
                              ? `rias2-${prefix}-ci-level-error`
                              : undefined
                          }
                        />
                        <FieldError id={`rias2-${prefix}-ci-level-error`}>
                          {errors[`${prefix}_ci_level`]}
                        </FieldError>
                      </Field>

                      <Field>
                        <Label htmlFor={`rias2-${prefix}-ci-lower`}>IC inferior</Label>
                        <Input
                          id={`rias2-${prefix}-ci-lower`}
                          name={`${prefix}_ci_lower`}
                          type="number"
                          inputMode="numeric"
                          min={0}
                          max={250}
                          value={draft.ciLower}
                          onChange={(event) =>
                            updateIndex(draft.code, { ciLower: event.target.value })
                          }
                          aria-invalid={Boolean(errors[`${prefix}_ci`])}
                          aria-describedby={
                            errors[`${prefix}_ci`] ? `rias2-${prefix}-ci-error` : undefined
                          }
                        />
                      </Field>

                      <Field>
                        <Label htmlFor={`rias2-${prefix}-ci-upper`}>IC superior</Label>
                        <Input
                          id={`rias2-${prefix}-ci-upper`}
                          name={`${prefix}_ci_upper`}
                          type="number"
                          inputMode="numeric"
                          min={0}
                          max={250}
                          value={draft.ciUpper}
                          onChange={(event) =>
                            updateIndex(draft.code, { ciUpper: event.target.value })
                          }
                          aria-invalid={Boolean(errors[`${prefix}_ci`])}
                          aria-describedby={
                            errors[`${prefix}_ci`] ? `rias2-${prefix}-ci-error` : undefined
                          }
                        />
                        <FieldError id={`rias2-${prefix}-ci-error`}>
                          {errors[`${prefix}_ci`]}
                        </FieldError>
                      </Field>
                    </div>
                  </fieldset>
                );
              })}
            </div>
          </div>
        ) : null}

        {currentStep.key === "interpretation" ? (
          <div className="space-y-4">
            <Field>
              <Label htmlFor="rias2-interpretation">Interpretação do profissional</Label>
              <textarea
                id="rias2-interpretation"
                value={interpretation}
                onChange={(event) => setInterpretation(event.target.value)}
                rows={7}
                maxLength={20_000}
                placeholder="Registre sua leitura clínica autoral, considerando história, contexto e demais dados da avaliação."
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-invalid:border-destructive"
              />
              <FieldHint>
                O sistema não classifica, não diagnostica e não substitui a interpretação do
                profissional.
              </FieldHint>
            </Field>
          </div>
        ) : null}

        {currentStep.key === "review" ? (
          <div className="space-y-6">
            <div className="grid gap-3 rounded-md border bg-muted/30 px-4 py-3 text-sm sm:grid-cols-2">
              <p>
                <span className="text-muted-foreground">Paciente: </span>
                {selectedPatient?.full_name ?? "—"}
              </p>
              <p>
                <span className="text-muted-foreground">Formulário: </span>
                {assessmentFormLabel(form)}
              </p>
              <p>
                <span className="text-muted-foreground">Aplicação: </span>
                {formatIsoDate(applicationDate)}
              </p>
              <p>
                <span className="text-muted-foreground">Idade na aplicação: </span>
                {ageLabel ?? "—"}
              </p>
              <p>
                <span className="text-muted-foreground">Versão: </span>
                {instrumentVersion.trim() || "—"}
              </p>
              <p>
                <span className="text-muted-foreground">Respondente: </span>
                {respondent.trim() || "—"}
              </p>
            </div>

            <section className="space-y-3">
              <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                Subtestes
              </h3>
              <div className="overflow-x-auto rounded-md border">
                <table className="w-full text-left text-sm">
                  <caption className="sr-only">Escores brutos e escores T por subteste</caption>
                  <thead className="bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
                    <tr>
                      <th scope="col" className="px-3 py-2 font-medium">
                        Subteste
                      </th>
                      <th scope="col" className="px-3 py-2 font-medium">
                        Bruto
                      </th>
                      <th scope="col" className="px-3 py-2 font-medium">
                        Escore T
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {includedSubtests.map((draft) => (
                      <tr key={draft.code} className="border-t">
                        <th scope="row" className="px-3 py-2 font-normal">
                          {RIAS2_SUBTESTS.find((item) => item.code === draft.code)?.label ??
                            draft.code}
                        </th>
                        <td className="px-3 py-2">{draft.rawScore.trim() || "—"}</td>
                        <td className="px-3 py-2">{draft.tScore.trim() || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="space-y-3">
              <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                Índices
              </h3>
              <div className="overflow-x-auto rounded-md border">
                <table className="w-full text-left text-sm">
                  <caption className="sr-only">Escores dos índices do RIAS-2</caption>
                  <thead className="bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
                    <tr>
                      <th scope="col" className="px-3 py-2 font-medium">
                        Índice
                      </th>
                      <th scope="col" className="px-3 py-2 font-medium">
                        Resultado
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {includedIndexes.map(({ definition, draft }) => (
                      <tr key={definition.code} className="border-t">
                        <th scope="row" className="px-3 py-2 font-normal">
                          {definition.shortLabel}
                        </th>
                        <td className="px-3 py-2">{draft ? standardScoreSummary(draft) : "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            <section className="space-y-2">
              <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                Interpretação
              </h3>
              <p className="whitespace-pre-wrap rounded-md border px-4 py-3 text-sm leading-relaxed">
                {interpretation.trim() || "Não informada nesta correção."}
              </p>
            </section>

            <div className="space-y-2 rounded-md border border-amber-600/30 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              <label className="flex items-start gap-3">
                <input
                  type="checkbox"
                  id="rias2-conversion-verified"
                  className="mt-0.5 size-4 rounded border-amber-600/50"
                  checked={conversionVerified}
                  onChange={(event) => {
                    setConversionVerified(event.target.checked);
                    if (event.target.checked) {
                      setErrors((current) => {
                        const next = { ...current };
                        delete next.conversion_verified;
                        return next;
                      });
                    }
                  }}
                  aria-invalid={Boolean(errors.conversion_verified)}
                  aria-describedby={
                    errors.conversion_verified ? "rias2-conversion-error" : undefined
                  }
                />
                <span>
                  Confirmo que conferi todas as conversões (escores T dos subtestes, escores
                  padronizados dos índices, percentis e intervalos de confiança) nas tabelas
                  normativas oficiais da edição licenciada do RIAS-2.
                </span>
              </label>
              <FieldError id="rias2-conversion-error">{errors.conversion_verified}</FieldError>
            </div>

            <div className="rounded-md border border-dashed px-4 py-3 text-sm text-muted-foreground">
              <p className="font-medium text-foreground">Limites deste recurso</p>
              <ul className="mt-1 list-disc space-y-1 pl-5">
                <li>O sistema não estima, interpola ou inventa escores normativos.</li>
                <li>
                  A classificação clínica e a interpretação final são responsabilidade do
                  profissional.
                </li>
                <li>
                  Esta correção não gera laudo automaticamente, não é assinada e não é entregue.
                </li>
              </ul>
            </div>
          </div>
        ) : null}
      </div>

      <div className="flex flex-col-reverse gap-3 border-t pt-4 sm:flex-row sm:items-center sm:justify-between">
        <Button
          type="button"
          variant="outline"
          onClick={handleBack}
          disabled={step === 0 || pending}
        >
          <ChevronLeft aria-hidden="true" />
          Voltar
        </Button>

        {isReview ? (
          <Button type="submit" disabled={pending}>
            {pending ? (
              <>
                <Loader2 aria-hidden="true" className="animate-spin" />
                Salvando correção...
              </>
            ) : (
              "Salvar e vincular ao paciente"
            )}
          </Button>
        ) : (
          <Button type="button" onClick={handleNext} disabled={pending}>
            {step === LAST_STEP - 1 ? "Revisar correção" : "Avançar"}
            <ChevronRight aria-hidden="true" />
          </Button>
        )}
      </div>
    </form>
  );
}
