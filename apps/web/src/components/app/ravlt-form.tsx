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
  RavltForm,
} from "@/lib/api/types";
import {
  RAVLT_DERIVED_INDICATORS,
  RAVLT_FORM,
  RAVLT_FORMS,
  RAVLT_SCORE_FIELDS,
  applicationAgeLabel,
  applicationAgeYears,
  assessmentFormLabel,
  buildRavltAssessmentContent,
  createRavltScoresDraft,
  ravltAgeBandForYears,
  type RavltScoresDraft,
} from "@/lib/assessments";
import { formatIsoDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { validateAssessmentDate } from "@/lib/validation/clinical";

interface RavltAssessmentFormProps {
  organizationId: string;
  patients: Patient[];
  defaultPatientId?: string;
  today: string;
}

type StepKey = "identification" | "learning" | "recall" | "interpretation" | "review";

const STEPS: Array<{ key: StepKey; label: string; title: string; description: string }> = [
  {
    key: "identification",
    label: "Identificação",
    title: "Identificação da aplicação",
    description:
      "Vincule a correção ao paciente e registre a versão, o respondente e a data da aplicação.",
  },
  {
    key: "learning",
    label: "Aprendizagem",
    title: "Tentativas de aprendizagem da lista A",
    description: "Registre os acertos de A1 a A5, cada um com valor inteiro de 0 a 15.",
  },
  {
    key: "recall",
    label: "Evocação",
    title: "Interferência, evocação e reconhecimento",
    description:
      "Registre B1, A6, A7 e o escore R. Os índices derivados são calculados automaticamente.",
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
      "Confira os dados, confirme a conferência das tabelas normativas e salve a correção vinculada ao paciente.",
  },
];

const LAST_STEP = STEPS.length - 1;

interface RavltDerivedScores {
  total: number;
  alt: number;
  ve: number | null;
  ip: number | null;
  ir: number | null;
}

function parseInteger(value: string): number | null {
  const trimmed = value.trim();
  if (!/^-?\d+$/.test(trimmed)) {
    return null;
  }
  const parsed = Number(trimmed);
  return Number.isSafeInteger(parsed) ? parsed : null;
}

function scoreInRange(value: string, min: number, max: number): number | null {
  const parsed = parseInteger(value);
  if (parsed === null || parsed < min || parsed > max) {
    return null;
  }
  return parsed;
}

function computeDerived(scores: RavltScoresDraft): RavltDerivedScores | null {
  const a1 = scoreInRange(scores.a1, 0, 15);
  const a2 = scoreInRange(scores.a2, 0, 15);
  const a3 = scoreInRange(scores.a3, 0, 15);
  const a4 = scoreInRange(scores.a4, 0, 15);
  const a5 = scoreInRange(scores.a5, 0, 15);
  const b1 = scoreInRange(scores.b1, 0, 15);
  const a6 = scoreInRange(scores.a6, 0, 15);
  const a7 = scoreInRange(scores.a7, 0, 15);
  if ([a1, a2, a3, a4, a5, b1, a6, a7].some((value) => value === null)) {
    return null;
  }

  const total = (a1 as number) + (a2 as number) + (a3 as number) + (a4 as number) + (a5 as number);
  return {
    total,
    alt: total - 5 * (a1 as number),
    ve: a6 === 0 ? null : (a7 as number) / (a6 as number),
    ip: a1 === 0 ? null : (b1 as number) / (a1 as number),
    ir: a5 === 0 ? null : (a6 as number) / (a5 as number),
  };
}

function formatRatio(value: number | null): string {
  return value === null ? "—" : value.toFixed(2).replace(".", ",");
}

function derivedFullName(code: "total" | "alt" | "ve" | "ip" | "ir"): string {
  return RAVLT_DERIVED_INDICATORS.find((item) => item.code === code)?.fullName ?? code;
}

export function RavltAssessmentForm({
  organizationId,
  patients,
  defaultPatientId,
  today,
}: RavltAssessmentFormProps) {
  const router = useRouter();
  const initialPatientId =
    defaultPatientId && patients.some((patient) => patient.id === defaultPatientId)
      ? defaultPatientId
      : (patients[0]?.id ?? "");

  const [patientId, setPatientId] = useState(initialPatientId);
  const [form, setForm] = useState<RavltForm>(RAVLT_FORM);
  const [instrumentVersion, setInstrumentVersion] = useState("");
  const [respondent, setRespondent] = useState("");
  const [applicationDate, setApplicationDate] = useState(today);
  const [scores, setScores] = useState<RavltScoresDraft>(() => createRavltScoresDraft());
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
  const ageYears =
    selectedPatient && applicationDate
      ? applicationAgeYears(selectedPatient.birth_date, applicationDate)
      : null;
  const ageBand = ageYears === null ? null : ravltAgeBandForYears(ageYears);
  const derived = computeDerived(scores);

  function updateScore(field: keyof RavltScoresDraft, value: string) {
    setScores((current) => ({ ...current, [field]: value }));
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
    } else if (ageYears !== null && ageYears < 6) {
      next.application_date =
        "O RAVLT está disponível a partir de 6 anos completos na data da aplicação.";
    }
    return next;
  }

  function validateLearning(): Record<string, string> {
    const next: Record<string, string> = {};
    for (const definition of RAVLT_SCORE_FIELDS) {
      if (definition.group !== "learning") {
        continue;
      }
      if (scoreInRange(scores[definition.field], definition.min, definition.max) === null) {
        next[definition.field] = `Informe o escore ${definition.shortLabel} de 0 a 15.`;
      }
    }
    return next;
  }

  function validateRecall(): Record<string, string> {
    const next: Record<string, string> = {};
    for (const definition of RAVLT_SCORE_FIELDS) {
      if (definition.group === "learning") {
        continue;
      }
      if (scoreInRange(scores[definition.field], definition.min, definition.max) === null) {
        next[definition.field] =
          definition.field === "r"
            ? "Informe o escore R de -50 a 15."
            : `Informe o escore ${definition.shortLabel} de 0 a 15.`;
      }
    }
    if (scores.recognitionHits.trim() && scoreInRange(scores.recognitionHits, 0, 50) === null) {
      next.recognitionHits = "Os acertos de reconhecimento devem ser inteiros de 0 a 50.";
    }
    return next;
  }

  function validateStep(key: StepKey): Record<string, string> {
    if (key === "identification") {
      return validateIdentification();
    }
    if (key === "learning") {
      return validateLearning();
    }
    if (key === "recall") {
      return validateRecall();
    }
    return {};
  }

  function validateAll(): Record<string, string> {
    return {
      ...validateIdentification(),
      ...validateLearning(),
      ...validateRecall(),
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
      setErrors({
        conversion_verified: "Confirme a conferência das tabelas normativas licenciadas.",
      });
      setStepError(true);
      return;
    }

    setErrors({});
    setStepError(false);
    setPending(true);
    try {
      const content = buildRavltAssessmentContent({
        form,
        instrumentVersion,
        respondent,
        applicationDate,
        scores,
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
  const learningFields = RAVLT_SCORE_FIELDS.filter((definition) => definition.group === "learning");
  const recallFields = RAVLT_SCORE_FIELDS.filter((definition) => definition.group !== "learning");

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
            id="ravlt-step-title"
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
              <Label htmlFor="ravlt-patient">Paciente</Label>
              <Select
                id="ravlt-patient"
                name="patient_id"
                value={patientId}
                onChange={(event) => setPatientId(event.target.value)}
                aria-invalid={Boolean(errors.patient_id)}
                aria-describedby={errors.patient_id ? "ravlt-patient-error" : undefined}
                required
              >
                {patients.length === 0 ? <option value="">Nenhum paciente</option> : null}
                {patients.map((patient) => (
                  <option key={patient.id} value={patient.id}>
                    {patient.full_name} — nascimento {formatIsoDate(patient.birth_date)}
                  </option>
                ))}
              </Select>
              <FieldError id="ravlt-patient-error">{errors.patient_id}</FieldError>
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field>
                <Label htmlFor="ravlt-form">Formulário</Label>
                <Select
                  id="ravlt-form"
                  name="form"
                  value={form}
                  onChange={(event) => setForm(event.target.value as RavltForm)}
                >
                  {RAVLT_FORMS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </Select>
                <FieldHint>Correção completa dos 14 indicadores do RAVLT.</FieldHint>
              </Field>

              <Field>
                <Label htmlFor="ravlt-date">Data da aplicação</Label>
                <Input
                  id="ravlt-date"
                  name="application_date"
                  type="date"
                  value={applicationDate}
                  max={today}
                  onChange={(event) => setApplicationDate(event.target.value)}
                  aria-invalid={Boolean(errors.application_date)}
                  aria-describedby={errors.application_date ? "ravlt-date-error" : "ravlt-age-hint"}
                  required
                />
                <FieldError id="ravlt-date-error">{errors.application_date}</FieldError>
                <FieldHint id="ravlt-age-hint">
                  {ageLabel
                    ? `Idade na aplicação: ${ageLabel}.${ageBand ? ` Faixa normativa: ${ageBand.label}.` : ""}`
                    : "Selecione paciente e data."}
                </FieldHint>
              </Field>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field>
                <Label htmlFor="ravlt-version">Versão ou adaptação</Label>
                <Input
                  id="ravlt-version"
                  name="instrument_version"
                  value={instrumentVersion}
                  onChange={(event) => setInstrumentVersion(event.target.value)}
                  maxLength={120}
                  placeholder="Ex.: tabelas licenciadas 2026-12-14"
                  aria-invalid={Boolean(errors.instrument_version)}
                  aria-describedby={errors.instrument_version ? "ravlt-version-error" : undefined}
                  required
                />
                <FieldError id="ravlt-version-error">{errors.instrument_version}</FieldError>
              </Field>

              <Field>
                <Label htmlFor="ravlt-respondent">Respondente</Label>
                <Input
                  id="ravlt-respondent"
                  name="respondent"
                  value={respondent}
                  onChange={(event) => setRespondent(event.target.value)}
                  maxLength={120}
                  placeholder="Ex.: psicólogo aplicador"
                  aria-invalid={Boolean(errors.respondent)}
                  aria-describedby={errors.respondent ? "ravlt-respondent-error" : undefined}
                  required
                />
                <FieldError id="ravlt-respondent-error">{errors.respondent}</FieldError>
              </Field>
            </div>
          </div>
        ) : null}

        {currentStep.key === "learning" ? (
          <div className="space-y-4">
            <Alert tone="info">
              <p>
                Registre o número de acertos de cada tentativa da lista A. O sistema calcula o
                Total, o ALT e os índices derivados; a consulta normativa usa a faixa etária
                determinada pela data de nascimento e pela data da aplicação.
              </p>
            </Alert>

            <div className="grid gap-3 lg:grid-cols-2">
              {learningFields.map((definition) => (
                <Field key={definition.field}>
                  <Label htmlFor={`ravlt-${definition.field}`}>{definition.label}</Label>
                  <Input
                    id={`ravlt-${definition.field}`}
                    name={definition.field}
                    type="number"
                    inputMode="numeric"
                    min={definition.min}
                    max={definition.max}
                    value={scores[definition.field]}
                    onChange={(event) => updateScore(definition.field, event.target.value)}
                    aria-invalid={Boolean(errors[definition.field])}
                    aria-describedby={
                      errors[definition.field] ? `ravlt-${definition.field}-error` : undefined
                    }
                    required
                  />
                  <FieldError id={`ravlt-${definition.field}-error`}>
                    {errors[definition.field]}
                  </FieldError>
                  <FieldHint>{definition.hint}</FieldHint>
                </Field>
              ))}
            </div>
          </div>
        ) : null}

        {currentStep.key === "recall" ? (
          <div className="space-y-5">
            <Alert tone="info">
              <p>
                B1 é a lista de interferência; A6 é a evocação imediata após a interferência; A7 é a
                evocação tardia. O escore R deve ser transcrito manualmente da planilha licenciada.
                O sistema não aplica a regra de acertos de reconhecimento menos 35.
              </p>
            </Alert>

            <section className="space-y-3" aria-label="Interferência e evocação">
              <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                Interferência e evocação
              </h3>
              <div className="grid gap-3 lg:grid-cols-3">
                {recallFields
                  .filter((definition) => definition.group === "interference")
                  .map((definition) => (
                    <Field key={definition.field}>
                      <Label htmlFor={`ravlt-${definition.field}`}>{definition.label}</Label>
                      <Input
                        id={`ravlt-${definition.field}`}
                        name={definition.field}
                        type="number"
                        inputMode="numeric"
                        min={definition.min}
                        max={definition.max}
                        value={scores[definition.field]}
                        onChange={(event) => updateScore(definition.field, event.target.value)}
                        aria-invalid={Boolean(errors[definition.field])}
                        aria-describedby={
                          errors[definition.field] ? `ravlt-${definition.field}-error` : undefined
                        }
                        required
                      />
                      <FieldError id={`ravlt-${definition.field}-error`}>
                        {errors[definition.field]}
                      </FieldError>
                      <FieldHint>{definition.hint}</FieldHint>
                    </Field>
                  ))}
              </div>
            </section>

            <section className="space-y-3" aria-label="Reconhecimento">
              <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                Reconhecimento
              </h3>
              <div className="grid gap-3 lg:grid-cols-2">
                {recallFields
                  .filter((definition) => definition.group === "recognition")
                  .map((definition) => (
                    <Field key={definition.field}>
                      <Label htmlFor={`ravlt-${definition.field}`}>{definition.label}</Label>
                      <Input
                        id={`ravlt-${definition.field}`}
                        name={definition.field}
                        type="number"
                        inputMode="numeric"
                        min={definition.min}
                        max={definition.max}
                        value={scores[definition.field]}
                        onChange={(event) => updateScore(definition.field, event.target.value)}
                        aria-invalid={Boolean(errors[definition.field])}
                        aria-describedby={
                          errors[definition.field] ? `ravlt-${definition.field}-error` : undefined
                        }
                        required
                      />
                      <FieldError id={`ravlt-${definition.field}-error`}>
                        {errors[definition.field]}
                      </FieldError>
                      <FieldHint>{definition.hint}</FieldHint>
                    </Field>
                  ))}

                <Field>
                  <Label htmlFor="ravlt-recognition-hits">
                    Acertos de reconhecimento (opcional)
                  </Label>
                  <Input
                    id="ravlt-recognition-hits"
                    name="recognition_hits"
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={50}
                    value={scores.recognitionHits}
                    onChange={(event) => updateScore("recognitionHits", event.target.value)}
                    aria-invalid={Boolean(errors.recognitionHits)}
                    aria-describedby={
                      errors.recognitionHits ? "ravlt-recognition-hits-error" : undefined
                    }
                  />
                  <FieldError id="ravlt-recognition-hits-error">
                    {errors.recognitionHits}
                  </FieldError>
                  <FieldHint>
                    Apenas referência da aplicação (0 a 50). Não é usado para calcular R.
                  </FieldHint>
                </Field>
              </div>
            </section>

            <section className="space-y-3" aria-label="Índices derivados">
              <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                Índices derivados
              </h3>
              <div className="overflow-x-auto rounded-md border">
                <table className="w-full text-left text-sm">
                  <caption className="sr-only">
                    Índices derivados calculados a partir das tentativas
                  </caption>
                  <thead className="bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
                    <tr>
                      <th scope="col" className="px-3 py-2 font-medium">
                        Indicador
                      </th>
                      <th scope="col" className="px-3 py-2 font-medium">
                        Cálculo
                      </th>
                      <th scope="col" className="px-3 py-2 font-medium">
                        Resultado
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="border-t">
                      <th scope="row" className="px-3 py-2 font-normal">
                        <span className="font-medium">Total</span>
                        <span className="block text-xs text-muted-foreground">
                          {derivedFullName("total")}
                        </span>
                      </th>
                      <td className="px-3 py-2 text-muted-foreground">A1 + A2 + A3 + A4 + A5</td>
                      <td className="px-3 py-2">{derived ? derived.total : "—"}</td>
                    </tr>
                    <tr className="border-t">
                      <th scope="row" className="px-3 py-2 font-normal">
                        <span className="font-medium">ALT</span>
                        <span className="block text-xs text-muted-foreground">
                          {derivedFullName("alt")}
                        </span>
                      </th>
                      <td className="px-3 py-2 text-muted-foreground">Total − 5 × A1</td>
                      <td className="px-3 py-2">{derived ? derived.alt : "—"}</td>
                    </tr>
                    <tr className="border-t">
                      <th scope="row" className="px-3 py-2 font-normal">
                        <span className="font-medium">VE</span>
                        <span className="block text-xs text-muted-foreground">
                          {derivedFullName("ve")}
                        </span>
                      </th>
                      <td className="px-3 py-2 text-muted-foreground">A7 ÷ A6</td>
                      <td className="px-3 py-2">
                        {derived ? formatRatio(derived.ve) : "—"}
                        {derived && derived.ve === null ? (
                          <span className="ml-2 text-xs text-muted-foreground">
                            A6 = 0: não calculável
                          </span>
                        ) : null}
                      </td>
                    </tr>
                    <tr className="border-t">
                      <th scope="row" className="px-3 py-2 font-normal">
                        <span className="font-medium">IP</span>
                        <span className="block text-xs text-muted-foreground">
                          {derivedFullName("ip")}
                        </span>
                      </th>
                      <td className="px-3 py-2 text-muted-foreground">B1 ÷ A1</td>
                      <td className="px-3 py-2">
                        {derived ? formatRatio(derived.ip) : "—"}
                        {derived && derived.ip === null ? (
                          <span className="ml-2 text-xs text-muted-foreground">
                            A1 = 0: não calculável
                          </span>
                        ) : null}
                      </td>
                    </tr>
                    <tr className="border-t">
                      <th scope="row" className="px-3 py-2 font-normal">
                        <span className="font-medium">IR</span>
                        <span className="block text-xs text-muted-foreground">
                          {derivedFullName("ir")}
                        </span>
                      </th>
                      <td className="px-3 py-2 text-muted-foreground">A6 ÷ A5</td>
                      <td className="px-3 py-2">
                        {derived ? formatRatio(derived.ir) : "—"}
                        {derived && derived.ir === null ? (
                          <span className="ml-2 text-xs text-muted-foreground">
                            A5 = 0: não calculável
                          </span>
                        ) : null}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
              <p className="text-xs text-muted-foreground">
                Os índices calculados só recebem percentil após a conferência na faixa etária
                correspondente. O sistema não interpola valores.
              </p>
            </section>
          </div>
        ) : null}

        {currentStep.key === "interpretation" ? (
          <div className="space-y-4">
            <Field>
              <Label htmlFor="ravlt-interpretation">Interpretação do profissional</Label>
              <textarea
                id="ravlt-interpretation"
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
                <span className="text-muted-foreground">Faixa normativa: </span>
                {ageBand?.label ?? "—"}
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
                Escores registrados
              </h3>
              <div className="overflow-x-auto rounded-md border">
                <table className="w-full text-left text-sm">
                  <caption className="sr-only">Escores registrados do RAVLT</caption>
                  <thead className="bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
                    <tr>
                      <th scope="col" className="px-3 py-2 font-medium">
                        Indicador
                      </th>
                      <th scope="col" className="px-3 py-2 font-medium">
                        Escore
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {RAVLT_SCORE_FIELDS.map((definition) => (
                      <tr key={definition.field} className="border-t">
                        <th scope="row" className="px-3 py-2 font-normal">
                          {definition.shortLabel}
                        </th>
                        <td className="px-3 py-2">{scores[definition.field].trim() || "—"}</td>
                      </tr>
                    ))}
                    <tr className="border-t">
                      <th scope="row" className="px-3 py-2 font-normal">
                        Acertos de reconhecimento
                      </th>
                      <td className="px-3 py-2">{scores.recognitionHits.trim() || "—"}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>

            <section className="space-y-3">
              <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                Índices derivados
              </h3>
              <div className="overflow-x-auto rounded-md border">
                <table className="w-full text-left text-sm">
                  <caption className="sr-only">Índices derivados do RAVLT</caption>
                  <thead className="bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
                    <tr>
                      <th scope="col" className="px-3 py-2 font-medium">
                        Indicador
                      </th>
                      <th scope="col" className="px-3 py-2 font-medium">
                        Resultado
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="border-t">
                      <th scope="row" className="px-3 py-2 font-normal">
                        <span className="font-medium">Total (A1–A5)</span>
                        <span className="block text-xs text-muted-foreground">
                          {derivedFullName("total")}
                        </span>
                      </th>
                      <td className="px-3 py-2">{derived ? derived.total : "—"}</td>
                    </tr>
                    <tr className="border-t">
                      <th scope="row" className="px-3 py-2 font-normal">
                        <span className="font-medium">ALT</span>
                        <span className="block text-xs text-muted-foreground">
                          {derivedFullName("alt")}
                        </span>
                      </th>
                      <td className="px-3 py-2">{derived ? derived.alt : "—"}</td>
                    </tr>
                    <tr className="border-t">
                      <th scope="row" className="px-3 py-2 font-normal">
                        <span className="font-medium">VE</span>
                        <span className="block text-xs text-muted-foreground">
                          {derivedFullName("ve")}
                        </span>
                      </th>
                      <td className="px-3 py-2">{derived ? formatRatio(derived.ve) : "—"}</td>
                    </tr>
                    <tr className="border-t">
                      <th scope="row" className="px-3 py-2 font-normal">
                        <span className="font-medium">IP</span>
                        <span className="block text-xs text-muted-foreground">
                          {derivedFullName("ip")}
                        </span>
                      </th>
                      <td className="px-3 py-2">{derived ? formatRatio(derived.ip) : "—"}</td>
                    </tr>
                    <tr className="border-t">
                      <th scope="row" className="px-3 py-2 font-normal">
                        <span className="font-medium">IR</span>
                        <span className="block text-xs text-muted-foreground">
                          {derivedFullName("ir")}
                        </span>
                      </th>
                      <td className="px-3 py-2">{derived ? formatRatio(derived.ir) : "—"}</td>
                    </tr>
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
                  id="ravlt-conversion-verified"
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
                    errors.conversion_verified ? "ravlt-conversion-error" : undefined
                  }
                />
                <span>
                  Confirmo que conferi a faixa etária e a versão das tabelas normativas do RAVLT no
                  material licenciado antes de salvar esta correção.
                </span>
              </label>
              <FieldError id="ravlt-conversion-error">{errors.conversion_verified}</FieldError>
            </div>

            <div className="rounded-md border border-dashed px-4 py-3 text-sm text-muted-foreground">
              <p className="font-medium text-foreground">Limites deste recurso</p>
              <ul className="mt-1 list-disc space-y-1 pl-5">
                <li>
                  A consulta normativa reproduz a busca aproximada e as particularidades estruturais
                  da planilha versionada; confira cada resultado no material licenciado.
                </li>
                <li>
                  Escores abaixo do menor limite da tabela ficam sem percentil; acima do maior
                  limite, o percentil segue a última linha da tabela, como no PROCV da planilha, sem
                  interpolação ou estimativa.
                </li>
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
