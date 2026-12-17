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
  VinelandForm,
  VinelandSubdomainCode,
} from "@/lib/api/types";
import {
  INTERVIEW_COMPREHENSIVE_FORM,
  VINELAND_DOMAINS,
  VINELAND_FORMS,
  VINELAND_SUBDOMAINS,
  applicationAgeLabel,
  assessmentFormLabel,
  buildAssessmentContent,
  createDomainDrafts,
  createSubdomainDrafts,
  domainLabel,
  emptyStandardScoreDraft,
  isDomainLevelForm,
  parseItemScores,
  scoreInterviewItems,
  subdomainLabel,
  type DomainDraft,
  type MaladaptiveDraft,
  type StandardScoreDraft,
  type SubdomainDraft,
} from "@/lib/assessments";
import { formatIsoDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { validateAssessmentDate } from "@/lib/validation/clinical";

interface VinelandAssessmentFormProps {
  organizationId: string;
  patients: Patient[];
  defaultPatientId?: string;
  today: string;
}

type StepKey = "identification" | "raw" | "conversions" | "complementary" | "review";

const STEPS: Array<{ key: StepKey; label: string; title: string; description: string }> = [
  {
    key: "identification",
    label: "Identificação",
    title: "Identificação da aplicação",
    description:
      "Vincule a correção ao paciente e registre o formulário, o respondente e a data da aplicação.",
  },
  {
    key: "raw",
    label: "Escores brutos",
    title: "Escores brutos por subdomínio",
    description:
      "Transcreva os escores brutos. Na entrevista abrangente, o assistente pode aplicar base e teto à sequência de itens.",
  },
  {
    key: "conversions",
    label: "Conversões",
    title: "Conversões padronizadas",
    description:
      "Informe os escores da escala v, dos domínios e do ABC exatamente como nas tabelas normativas oficiais.",
  },
  {
    key: "complementary",
    label: "Complementares",
    title: "Dados complementares e interpretação",
    description:
      "Registre idade equivalente, GSV, comportamentos mal-adaptativos e a interpretação do profissional.",
  },
  {
    key: "review",
    label: "Revisão",
    title: "Revisão e salvamento",
    description:
      "Confira todas as etapas, confirme a conferência das tabelas oficiais e salve a correção vinculada ao paciente.",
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

function traceFromDraft(draft: SubdomainDraft) {
  const parsed = parseItemScores(draft.itemInput);
  if (!parsed.ok) {
    return null;
  }
  const scored = scoreInterviewItems(parsed.scores);
  return scored.ok ? scored.trace : null;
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

export function VinelandAssessmentForm({
  organizationId,
  patients,
  defaultPatientId,
  today,
}: VinelandAssessmentFormProps) {
  const router = useRouter();
  const initialPatientId =
    defaultPatientId && patients.some((patient) => patient.id === defaultPatientId)
      ? defaultPatientId
      : (patients[0]?.id ?? "");

  const [patientId, setPatientId] = useState(initialPatientId);
  const [form, setForm] = useState<VinelandForm>(INTERVIEW_COMPREHENSIVE_FORM);
  const [instrumentVersion, setInstrumentVersion] = useState("");
  const [respondent, setRespondent] = useState("");
  const [applicationDate, setApplicationDate] = useState(today);
  const [includeMotor, setIncludeMotor] = useState(false);
  const [subdomains, setSubdomains] = useState<SubdomainDraft[]>(() =>
    createSubdomainDrafts(false),
  );
  const [domains, setDomains] = useState<DomainDraft[]>(() => createDomainDrafts(false));
  const [abc, setAbc] = useState<StandardScoreDraft>(emptyStandardScoreDraft);
  const [maladaptive, setMaladaptive] = useState<MaladaptiveDraft>({
    internalizing: "",
    externalizing: "",
    criticalItems: "",
  });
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

  function updateSubdomain(code: VinelandSubdomainCode, patch: Partial<SubdomainDraft>) {
    setSubdomains((current) =>
      current.map((draft) => (draft.code === code ? { ...draft, ...patch } : draft)),
    );
  }

  function updateDomain(code: DomainDraft["code"], patch: Partial<DomainDraft>) {
    setDomains((current) =>
      current.map((draft) => (draft.code === code ? { ...draft, ...patch } : draft)),
    );
  }

  function handleItemInput(code: VinelandSubdomainCode, value: string) {
    setSubdomains((current) =>
      current.map((draft) => {
        if (draft.code !== code) {
          return draft;
        }
        const next = { ...draft, itemInput: value };
        const parsed = parseItemScores(value);
        if (parsed.ok) {
          const scored = scoreInterviewItems(parsed.scores);
          if (scored.ok) {
            next.rawScore = String(scored.trace.rawScore);
          }
        }
        return next;
      }),
    );
  }

  function handleFormChange(value: VinelandForm) {
    setForm(value);
    if (value !== INTERVIEW_COMPREHENSIVE_FORM) {
      setSubdomains((current) => current.map((draft) => ({ ...draft, itemInput: "" })));
    }
  }

  function handleMotorToggle(checked: boolean) {
    setIncludeMotor(checked);
    if (checked) {
      if (!isDomainLevelForm(form)) {
        setSubdomains((current) => {
          const existing = new Set(current.map((draft) => draft.code));
          return [
            ...current,
            ...createSubdomainDrafts(true).filter((item) => !existing.has(item.code)),
          ];
        });
      }
      setDomains((current) => {
        const existing = new Set(current.map((draft) => draft.code));
        return [...current, ...createDomainDrafts(true).filter((item) => !existing.has(item.code))];
      });
    } else {
      setSubdomains((current) =>
        current.filter((draft) => draft.code !== "motor_gross" && draft.code !== "motor_fine"),
      );
      setDomains((current) => current.filter((draft) => draft.code !== "motor"));
    }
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

  function validateRawScores(): Record<string, string> {
    const next: Record<string, string> = {};
    if (isDomainLevelForm(form)) {
      return next;
    }
    for (const draft of subdomains) {
      if (draft.itemInput.trim()) {
        const parsed = parseItemScores(draft.itemInput);
        if (!parsed.ok) {
          next[`items_${draft.code}`] = parsed.error;
          continue;
        }
        const scored = scoreInterviewItems(parsed.scores);
        if (!scored.ok) {
          next[`items_${draft.code}`] = scored.error;
        }
        continue;
      }

      const raw = parseInteger(draft.rawScore);
      if (raw === null || raw < 0 || raw > 999) {
        next[`raw_${draft.code}`] = "Informe o escore bruto entre 0 e 999.";
      }
    }
    return next;
  }

  function validateConversions(): Record<string, string> {
    const next: Record<string, string> = {};

    if (!isDomainLevelForm(form)) {
      for (const draft of subdomains) {
        const vScale = parseInteger(draft.vScale);
        if (vScale === null || vScale < 1 || vScale > 99) {
          next[`v_${draft.code}`] = "Informe a escala v entre 1 e 99.";
        }
      }
    }

    for (const draft of domains) {
      Object.assign(
        next,
        validateStandardScoreDraft(`domain_${draft.code}`, draft, domainLabel(draft.code)),
      );
    }

    Object.assign(next, validateStandardScoreDraft("abc", abc, "ABC"));
    return next;
  }

  function validateComplementary(): Record<string, string> {
    const next: Record<string, string> = {};

    if (!isDomainLevelForm(form)) {
      for (const draft of subdomains) {
        if (draft.ageEquivalent.trim().length > 40) {
          next[`age_${draft.code}`] = "A idade equivalente deve ter no máximo 40 caracteres.";
        }
        if (draft.gsv.trim()) {
          const gsv = parseInteger(draft.gsv);
          if (gsv === null || gsv < 0 || gsv > 999) {
            next[`gsv_${draft.code}`] = "Informe o GSV entre 0 e 999.";
          }
        }
      }
    }

    for (const [key, value] of [
      ["internalizing", maladaptive.internalizing],
      ["externalizing", maladaptive.externalizing],
    ] as const) {
      if (value.trim()) {
        const score = parseInteger(value);
        if (score === null || score < 1 || score > 99) {
          next[`maladaptive_${key}`] = "Informe a escala v entre 1 e 99.";
        }
      }
    }

    return next;
  }

  function validateStep(key: StepKey): Record<string, string> {
    if (key === "identification") {
      return validateIdentification();
    }
    if (key === "raw") {
      return validateRawScores();
    }
    if (key === "conversions") {
      return validateConversions();
    }
    if (key === "complementary") {
      return validateComplementary();
    }
    return {};
  }

  function validateAll(): Record<string, string> {
    return {
      ...validateIdentification(),
      ...validateRawScores(),
      ...validateConversions(),
      ...validateComplementary(),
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
      const content = buildAssessmentContent({
        form,
        instrumentVersion,
        respondent,
        applicationDate,
        subdomains,
        domains,
        abc,
        maladaptive,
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
  const itemAssistantAvailable = form === INTERVIEW_COMPREHENSIVE_FORM;
  const domainLevel = isDomainLevelForm(form);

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
            id="vineland-step-title"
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
              <Label htmlFor="vineland-patient">Paciente</Label>
              <Select
                id="vineland-patient"
                name="patient_id"
                value={patientId}
                onChange={(event) => setPatientId(event.target.value)}
                aria-invalid={Boolean(errors.patient_id)}
                aria-describedby={errors.patient_id ? "vineland-patient-error" : undefined}
                required
              >
                {patients.length === 0 ? <option value="">Nenhum paciente</option> : null}
                {patients.map((patient) => (
                  <option key={patient.id} value={patient.id}>
                    {patient.full_name} — nascimento {formatIsoDate(patient.birth_date)}
                  </option>
                ))}
              </Select>
              <FieldError id="vineland-patient-error">{errors.patient_id}</FieldError>
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field>
                <Label htmlFor="vineland-form">Formulário</Label>
                <Select
                  id="vineland-form"
                  name="form"
                  value={form}
                  onChange={(event) => handleFormChange(event.target.value as VinelandForm)}
                >
                  {VINELAND_FORMS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </Select>
                <FieldHint>
                  O cálculo automático por itens está disponível apenas na entrevista abrangente.
                </FieldHint>
              </Field>

              <Field>
                <Label htmlFor="vineland-date">Data da aplicação</Label>
                <Input
                  id="vineland-date"
                  name="application_date"
                  type="date"
                  value={applicationDate}
                  max={today}
                  onChange={(event) => setApplicationDate(event.target.value)}
                  aria-invalid={Boolean(errors.application_date)}
                  aria-describedby={
                    errors.application_date ? "vineland-date-error" : "vineland-age-hint"
                  }
                  required
                />
                <FieldError id="vineland-date-error">{errors.application_date}</FieldError>
                <FieldHint id="vineland-age-hint">
                  {ageLabel ? `Idade na aplicação: ${ageLabel}.` : "Selecione paciente e data."}
                </FieldHint>
              </Field>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field>
                <Label htmlFor="vineland-version">Versão ou adaptação</Label>
                <Input
                  id="vineland-version"
                  name="instrument_version"
                  value={instrumentVersion}
                  onChange={(event) => setInstrumentVersion(event.target.value)}
                  maxLength={120}
                  placeholder="Ex.: adaptação brasileira, edição licenciada"
                  aria-invalid={Boolean(errors.instrument_version)}
                  aria-describedby={
                    errors.instrument_version ? "vineland-version-error" : undefined
                  }
                  required
                />
                <FieldError id="vineland-version-error">{errors.instrument_version}</FieldError>
              </Field>

              <Field>
                <Label htmlFor="vineland-respondent">Respondente</Label>
                <Input
                  id="vineland-respondent"
                  name="respondent"
                  value={respondent}
                  onChange={(event) => setRespondent(event.target.value)}
                  maxLength={120}
                  placeholder="Ex.: cuidador principal, professor"
                  aria-invalid={Boolean(errors.respondent)}
                  aria-describedby={errors.respondent ? "vineland-respondent-error" : undefined}
                  required
                />
                <FieldError id="vineland-respondent-error">{errors.respondent}</FieldError>
              </Field>
            </div>
          </div>
        ) : null}

        {currentStep.key === "raw" ? (
          <div className="space-y-4">
            <Alert tone="info">
              <p>
                {domainLevel
                  ? "Este formulário de domínios não produz escores por subdomínio. Informe apenas os escores de domínio, o ABC e os dados complementares nas próximas etapas."
                  : itemAssistantAvailable
                    ? "No assistente por itens, informe a sequência do subdomínio com pontuações 0, 1 ou 2. A base usa a última sequência de quatro ou mais itens com 2; o teto usa a primeira sequência de quatro ou mais itens com 0. Itens anteriores à base recebem 2."
                    : "Para este formulário, transcreva o escore bruto apurado conforme o manual oficial. O cálculo automático por itens está disponível apenas na entrevista abrangente."}
              </p>
            </Alert>

            {domainLevel
              ? null
              : VINELAND_DOMAINS.map((domain) => {
                  const domainDrafts = VINELAND_SUBDOMAINS.filter(
                    (definition) => definition.domain === domain.code,
                  )
                    .map((definition) => subdomains.find((draft) => draft.code === definition.code))
                    .filter((draft): draft is SubdomainDraft => Boolean(draft));

                  if (domainDrafts.length === 0) {
                    return null;
                  }

                  return (
                    <section key={domain.code} className="space-y-3" aria-label={domain.label}>
                      <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                        {domain.label}
                      </h3>
                      <div className="grid gap-3 lg:grid-cols-2">
                        {domainDrafts.map((draft) => {
                          const trace = traceFromDraft(draft);
                          return (
                            <fieldset key={draft.code} className="space-y-3 rounded-md border p-4">
                              <legend className="px-1 text-sm font-medium">
                                {subdomainLabel(draft.code)}
                              </legend>

                              {itemAssistantAvailable ? (
                                <details className="rounded-md border bg-muted/20 p-3">
                                  <summary className="cursor-pointer text-sm font-medium">
                                    Calcular por sequência de itens (opcional)
                                  </summary>
                                  <div className="mt-3 space-y-2">
                                    <Label htmlFor={`vineland-items-${draft.code}`}>
                                      Sequência de itens (0, 1 ou 2)
                                    </Label>
                                    <textarea
                                      id={`vineland-items-${draft.code}`}
                                      value={draft.itemInput}
                                      onChange={(event) =>
                                        handleItemInput(draft.code, event.target.value)
                                      }
                                      rows={3}
                                      placeholder="Ex.: 2 2 2 2 1 1 0 0 0 0"
                                      aria-invalid={Boolean(errors[`items_${draft.code}`])}
                                      aria-describedby={`vineland-items-${draft.code}-hint`}
                                      className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-invalid:border-destructive"
                                    />
                                    <FieldHint id={`vineland-items-${draft.code}-hint`}>
                                      Separe por espaço ou vírgula. Deixe vazio para informar o
                                      bruto manualmente.
                                    </FieldHint>
                                    {trace ? (
                                      <p className="rounded-md bg-background px-3 py-2 text-xs text-muted-foreground">
                                        Base: itens {trace.basalStart}–{trace.basalEnd} · Teto:
                                        itens {trace.ceilingStart}–{trace.ceilingEnd} · Bruto
                                        calculado:{" "}
                                        <strong className="text-foreground">
                                          {trace.rawScore}
                                        </strong>
                                      </p>
                                    ) : null}
                                    <FieldError id={`vineland-items-${draft.code}-error`}>
                                      {errors[`items_${draft.code}`]}
                                    </FieldError>
                                  </div>
                                </details>
                              ) : null}

                              <Field>
                                <Label htmlFor={`vineland-raw-${draft.code}`}>Escore bruto</Label>
                                <Input
                                  id={`vineland-raw-${draft.code}`}
                                  type="number"
                                  inputMode="numeric"
                                  min={0}
                                  max={999}
                                  value={draft.rawScore}
                                  readOnly={Boolean(trace)}
                                  onChange={(event) =>
                                    updateSubdomain(draft.code, { rawScore: event.target.value })
                                  }
                                  aria-invalid={Boolean(errors[`raw_${draft.code}`])}
                                  aria-describedby={
                                    trace
                                      ? `vineland-raw-${draft.code}-hint`
                                      : errors[`raw_${draft.code}`]
                                        ? `vineland-raw-${draft.code}-error`
                                        : undefined
                                  }
                                  required
                                />
                                {trace ? (
                                  <FieldHint id={`vineland-raw-${draft.code}-hint`}>
                                    Calculado pela sequência de itens.
                                  </FieldHint>
                                ) : null}
                                <FieldError id={`vineland-raw-${draft.code}-error`}>
                                  {errors[`raw_${draft.code}`]}
                                </FieldError>
                              </Field>
                            </fieldset>
                          );
                        })}
                      </div>
                    </section>
                  );
                })}

            <div className="rounded-md border border-dashed p-4">
              <label className="flex items-start gap-3 text-sm">
                <input
                  type="checkbox"
                  className="mt-0.5 size-4 rounded border-input"
                  checked={includeMotor}
                  onChange={(event) => handleMotorToggle(event.target.checked)}
                />
                <span>
                  <span className="font-medium">Incluir habilidades motoras</span>
                  <span className="block text-muted-foreground">
                    Opcional. A pontuação motora fica fora do ABC e deve ser conferida nas tabelas
                    específicas.
                  </span>
                </span>
              </label>
            </div>
          </div>
        ) : null}

        {currentStep.key === "conversions" ? (
          <div className="space-y-4">
            <Alert tone="info">
              <p>
                As conversões não são calculadas pelo sistema. Transcreva os valores das tabelas
                normativas oficiais do Vineland-3, conferindo idade, formulário e versão. Nenhum
                escore é interpolado.
              </p>
            </Alert>

            {domainLevel ? null : (
              <section className="space-y-3" aria-label="Escala v dos subdomínios">
                <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                  Escala v por subdomínio (média 15, desvio-padrão 3)
                </h3>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {subdomains.map((draft) => (
                    <Field key={draft.code}>
                      <Label htmlFor={`vineland-v-${draft.code}`}>
                        {subdomainLabel(draft.code)}
                      </Label>
                      <Input
                        id={`vineland-v-${draft.code}`}
                        type="number"
                        inputMode="numeric"
                        min={1}
                        max={99}
                        value={draft.vScale}
                        onChange={(event) =>
                          updateSubdomain(draft.code, { vScale: event.target.value })
                        }
                        aria-invalid={Boolean(errors[`v_${draft.code}`])}
                        aria-describedby={
                          errors[`v_${draft.code}`]
                            ? `vineland-v-${draft.code}-error`
                            : `vineland-v-${draft.code}-hint`
                        }
                        required
                      />
                      {errors[`v_${draft.code}`] ? (
                        <FieldError id={`vineland-v-${draft.code}-error`}>
                          {errors[`v_${draft.code}`]}
                        </FieldError>
                      ) : (
                        <FieldHint id={`vineland-v-${draft.code}-hint`}>
                          Bruto informado: {draft.rawScore || "—"}
                        </FieldHint>
                      )}
                    </Field>
                  ))}
                </div>
              </section>
            )}

            <section className="space-y-3" aria-label="Escores de domínio">
              <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                Domínios (média 100, desvio-padrão 15)
              </h3>
              <div className="grid gap-4 lg:grid-cols-2">
                {domains.map((draft) => (
                  <fieldset key={draft.code} className="space-y-3 rounded-md border p-4">
                    <legend className="px-1 text-sm font-medium">{domainLabel(draft.code)}</legend>
                    <p className="text-xs text-muted-foreground">
                      Subdomínios:{" "}
                      {VINELAND_DOMAINS.find((item) => item.code === draft.code)
                        ?.subdomains.map(subdomainLabel)
                        .join(", ") ?? "—"}
                      {draft.code === "motor" ? " · fora do ABC" : ""}
                    </p>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <Field>
                        <Label htmlFor={`vineland-${draft.code}-standard`}>Escore padrão</Label>
                        <Input
                          id={`vineland-${draft.code}-standard`}
                          type="number"
                          inputMode="numeric"
                          min={20}
                          max={200}
                          value={draft.standardScore}
                          onChange={(event) =>
                            updateDomain(draft.code, { standardScore: event.target.value })
                          }
                          aria-invalid={Boolean(errors[`domain_${draft.code}_standard`])}
                          aria-describedby={
                            errors[`domain_${draft.code}_standard`]
                              ? `vineland-${draft.code}-standard-error`
                              : undefined
                          }
                          required
                        />
                        <FieldError id={`vineland-${draft.code}-standard-error`}>
                          {errors[`domain_${draft.code}_standard`]}
                        </FieldError>
                      </Field>

                      <Field>
                        <Label htmlFor={`vineland-${draft.code}-percentile`}>
                          Percentil (opcional)
                        </Label>
                        <Input
                          id={`vineland-${draft.code}-percentile`}
                          type="number"
                          inputMode="decimal"
                          min={0}
                          max={100}
                          step="0.1"
                          value={draft.percentile}
                          onChange={(event) =>
                            updateDomain(draft.code, { percentile: event.target.value })
                          }
                          aria-invalid={Boolean(errors[`domain_${draft.code}_percentile`])}
                          aria-describedby={
                            errors[`domain_${draft.code}_percentile`]
                              ? `vineland-${draft.code}-percentile-error`
                              : undefined
                          }
                        />
                        <FieldError id={`vineland-${draft.code}-percentile-error`}>
                          {errors[`domain_${draft.code}_percentile`]}
                        </FieldError>
                      </Field>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-3">
                      <Field>
                        <Label htmlFor={`vineland-${draft.code}-ci-level`}>Nível do IC (%)</Label>
                        <Input
                          id={`vineland-${draft.code}-ci-level`}
                          type="number"
                          inputMode="numeric"
                          min={1}
                          max={99}
                          value={draft.ciLevel}
                          onChange={(event) =>
                            updateDomain(draft.code, { ciLevel: event.target.value })
                          }
                          aria-invalid={Boolean(errors[`domain_${draft.code}_ci_level`])}
                          aria-describedby={
                            errors[`domain_${draft.code}_ci_level`]
                              ? `vineland-${draft.code}-ci-level-error`
                              : undefined
                          }
                        />
                        <FieldError id={`vineland-${draft.code}-ci-level-error`}>
                          {errors[`domain_${draft.code}_ci_level`]}
                        </FieldError>
                      </Field>

                      <Field>
                        <Label htmlFor={`vineland-${draft.code}-ci-lower`}>IC inferior</Label>
                        <Input
                          id={`vineland-${draft.code}-ci-lower`}
                          type="number"
                          inputMode="numeric"
                          min={0}
                          max={250}
                          value={draft.ciLower}
                          onChange={(event) =>
                            updateDomain(draft.code, { ciLower: event.target.value })
                          }
                          aria-invalid={Boolean(errors[`domain_${draft.code}_ci`])}
                          aria-describedby={
                            errors[`domain_${draft.code}_ci`]
                              ? `vineland-${draft.code}-ci-error`
                              : undefined
                          }
                        />
                      </Field>

                      <Field>
                        <Label htmlFor={`vineland-${draft.code}-ci-upper`}>IC superior</Label>
                        <Input
                          id={`vineland-${draft.code}-ci-upper`}
                          type="number"
                          inputMode="numeric"
                          min={0}
                          max={250}
                          value={draft.ciUpper}
                          onChange={(event) =>
                            updateDomain(draft.code, { ciUpper: event.target.value })
                          }
                          aria-invalid={Boolean(errors[`domain_${draft.code}_ci`])}
                          aria-describedby={
                            errors[`domain_${draft.code}_ci`]
                              ? `vineland-${draft.code}-ci-error`
                              : undefined
                          }
                        />
                      </Field>
                    </div>
                    <FieldError id={`vineland-${draft.code}-ci-error`}>
                      {errors[`domain_${draft.code}_ci`]}
                    </FieldError>
                  </fieldset>
                ))}
              </div>
            </section>

            <fieldset className="space-y-3 rounded-md border p-4">
              <legend className="px-1 text-sm font-medium">
                ABC — composto de adaptação comportamental
              </legend>
              <p className="text-xs text-muted-foreground">
                Composto dos três domínios principais. Habilidades motoras não entram no ABC.
              </p>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                <Field>
                  <Label htmlFor="vineland-abc-standard">Escore padrão</Label>
                  <Input
                    id="vineland-abc-standard"
                    type="number"
                    inputMode="numeric"
                    min={20}
                    max={200}
                    value={abc.standardScore}
                    onChange={(event) =>
                      setAbc((current) => ({ ...current, standardScore: event.target.value }))
                    }
                    aria-invalid={Boolean(errors.abc_standard)}
                    aria-describedby={
                      errors.abc_standard ? "vineland-abc-standard-error" : undefined
                    }
                    required
                  />
                  <FieldError id="vineland-abc-standard-error">{errors.abc_standard}</FieldError>
                </Field>

                <Field>
                  <Label htmlFor="vineland-abc-percentile">Percentil (opcional)</Label>
                  <Input
                    id="vineland-abc-percentile"
                    type="number"
                    inputMode="decimal"
                    min={0}
                    max={100}
                    step="0.1"
                    value={abc.percentile}
                    onChange={(event) =>
                      setAbc((current) => ({ ...current, percentile: event.target.value }))
                    }
                    aria-invalid={Boolean(errors.abc_percentile)}
                    aria-describedby={
                      errors.abc_percentile ? "vineland-abc-percentile-error" : undefined
                    }
                  />
                  <FieldError id="vineland-abc-percentile-error">
                    {errors.abc_percentile}
                  </FieldError>
                </Field>

                <Field>
                  <Label htmlFor="vineland-abc-ci-level">Nível do IC (%)</Label>
                  <Input
                    id="vineland-abc-ci-level"
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={99}
                    value={abc.ciLevel}
                    onChange={(event) =>
                      setAbc((current) => ({ ...current, ciLevel: event.target.value }))
                    }
                    aria-invalid={Boolean(errors.abc_ci_level)}
                    aria-describedby={
                      errors.abc_ci_level ? "vineland-abc-ci-level-error" : undefined
                    }
                  />
                  <FieldError id="vineland-abc-ci-level-error">{errors.abc_ci_level}</FieldError>
                </Field>

                <Field>
                  <Label htmlFor="vineland-abc-ci-lower">IC inferior</Label>
                  <Input
                    id="vineland-abc-ci-lower"
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={250}
                    value={abc.ciLower}
                    onChange={(event) =>
                      setAbc((current) => ({ ...current, ciLower: event.target.value }))
                    }
                    aria-invalid={Boolean(errors.abc_ci)}
                    aria-describedby={errors.abc_ci ? "vineland-abc-ci-error" : undefined}
                  />
                </Field>

                <Field>
                  <Label htmlFor="vineland-abc-ci-upper">IC superior</Label>
                  <Input
                    id="vineland-abc-ci-upper"
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={250}
                    value={abc.ciUpper}
                    onChange={(event) =>
                      setAbc((current) => ({ ...current, ciUpper: event.target.value }))
                    }
                    aria-invalid={Boolean(errors.abc_ci)}
                    aria-describedby={errors.abc_ci ? "vineland-abc-ci-error" : undefined}
                  />
                </Field>
              </div>
              <FieldError id="vineland-abc-ci-error">{errors.abc_ci}</FieldError>
            </fieldset>
          </div>
        ) : null}

        {currentStep.key === "complementary" ? (
          <div className="space-y-5">
            {domainLevel ? null : (
              <section className="space-y-3" aria-label="Idade equivalente e GSV">
                <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                  Idade equivalente e GSV por subdomínio (opcional)
                </h3>
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {subdomains.map((draft) => (
                    <fieldset key={draft.code} className="space-y-3 rounded-md border p-3">
                      <legend className="px-1 text-sm font-medium">
                        {subdomainLabel(draft.code)}
                      </legend>
                      <Field>
                        <Label htmlFor={`vineland-age-${draft.code}`}>Idade equivalente</Label>
                        <Input
                          id={`vineland-age-${draft.code}`}
                          value={draft.ageEquivalent}
                          onChange={(event) =>
                            updateSubdomain(draft.code, { ageEquivalent: event.target.value })
                          }
                          maxLength={40}
                          placeholder="Ex.: 5 anos e 2 meses"
                          aria-invalid={Boolean(errors[`age_${draft.code}`])}
                          aria-describedby={
                            errors[`age_${draft.code}`]
                              ? `vineland-age-${draft.code}-error`
                              : undefined
                          }
                        />
                        <FieldError id={`vineland-age-${draft.code}-error`}>
                          {errors[`age_${draft.code}`]}
                        </FieldError>
                      </Field>
                      <Field>
                        <Label htmlFor={`vineland-gsv-${draft.code}`}>GSV</Label>
                        <Input
                          id={`vineland-gsv-${draft.code}`}
                          type="number"
                          inputMode="numeric"
                          min={0}
                          max={999}
                          value={draft.gsv}
                          onChange={(event) =>
                            updateSubdomain(draft.code, { gsv: event.target.value })
                          }
                          aria-invalid={Boolean(errors[`gsv_${draft.code}`])}
                          aria-describedby={
                            errors[`gsv_${draft.code}`]
                              ? `vineland-gsv-${draft.code}-error`
                              : undefined
                          }
                        />
                        <FieldError id={`vineland-gsv-${draft.code}-error`}>
                          {errors[`gsv_${draft.code}`]}
                        </FieldError>
                      </Field>
                    </fieldset>
                  ))}
                </div>
              </section>
            )}

            <fieldset className="space-y-3 rounded-md border p-4">
              <legend className="px-1 text-sm font-medium">
                Comportamentos mal-adaptativos (opcional)
              </legend>
              <p className="text-xs text-muted-foreground">
                Escala v para internalizantes e externalizantes. Itens críticos são registrados
                individualmente, não somados e não entram no ABC.
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field>
                  <Label htmlFor="vineland-internalizing">Internalizantes (escala v)</Label>
                  <Input
                    id="vineland-internalizing"
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={99}
                    value={maladaptive.internalizing}
                    onChange={(event) =>
                      setMaladaptive((current) => ({
                        ...current,
                        internalizing: event.target.value,
                      }))
                    }
                    aria-invalid={Boolean(errors.maladaptive_internalizing)}
                    aria-describedby={
                      errors.maladaptive_internalizing ? "vineland-internalizing-error" : undefined
                    }
                  />
                  <FieldError id="vineland-internalizing-error">
                    {errors.maladaptive_internalizing}
                  </FieldError>
                </Field>

                <Field>
                  <Label htmlFor="vineland-externalizing">Externalizantes (escala v)</Label>
                  <Input
                    id="vineland-externalizing"
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={99}
                    value={maladaptive.externalizing}
                    onChange={(event) =>
                      setMaladaptive((current) => ({
                        ...current,
                        externalizing: event.target.value,
                      }))
                    }
                    aria-invalid={Boolean(errors.maladaptive_externalizing)}
                    aria-describedby={
                      errors.maladaptive_externalizing ? "vineland-externalizing-error" : undefined
                    }
                  />
                  <FieldError id="vineland-externalizing-error">
                    {errors.maladaptive_externalizing}
                  </FieldError>
                </Field>
              </div>

              <Field>
                <Label htmlFor="vineland-critical">Itens críticos observados (opcional)</Label>
                <textarea
                  id="vineland-critical"
                  value={maladaptive.criticalItems}
                  onChange={(event) =>
                    setMaladaptive((current) => ({
                      ...current,
                      criticalItems: event.target.value,
                    }))
                  }
                  rows={3}
                  maxLength={20_000}
                  placeholder="Descreva apenas itens críticos verificados no instrumento."
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-invalid:border-destructive"
                />
              </Field>
            </fieldset>

            <Field>
              <Label htmlFor="vineland-interpretation">Interpretação do profissional</Label>
              <textarea
                id="vineland-interpretation"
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

            {domainLevel ? (
              <p className="rounded-md border border-dashed px-4 py-3 text-sm text-muted-foreground">
                Formulário de domínios: esta correção não possui escores por subdomínio.
              </p>
            ) : (
              <section className="space-y-3">
                <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                  Escores por subdomínio
                </h3>
                <div className="overflow-x-auto rounded-md border">
                  <table className="w-full text-left text-sm">
                    <caption className="sr-only">
                      Escores brutos, escala v, idade equivalente e GSV por subdomínio
                    </caption>
                    <thead className="bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
                      <tr>
                        <th scope="col" className="px-3 py-2 font-medium">
                          Subdomínio
                        </th>
                        <th scope="col" className="px-3 py-2 font-medium">
                          Bruto
                        </th>
                        <th scope="col" className="px-3 py-2 font-medium">
                          Escala v
                        </th>
                        <th scope="col" className="px-3 py-2 font-medium">
                          Idade equiv.
                        </th>
                        <th scope="col" className="px-3 py-2 font-medium">
                          GSV
                        </th>
                        <th scope="col" className="px-3 py-2 font-medium">
                          Base/teto
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {subdomains.map((draft) => {
                        const trace = traceFromDraft(draft);
                        return (
                          <tr key={draft.code} className="border-t">
                            <th scope="row" className="px-3 py-2 font-normal">
                              {subdomainLabel(draft.code)}
                            </th>
                            <td className="px-3 py-2">{draft.rawScore || "—"}</td>
                            <td className="px-3 py-2">{draft.vScale || "—"}</td>
                            <td className="px-3 py-2">{draft.ageEquivalent.trim() || "—"}</td>
                            <td className="px-3 py-2">{draft.gsv.trim() || "—"}</td>
                            <td className="px-3 py-2 text-xs text-muted-foreground">
                              {trace
                                ? `Base ${trace.basalStart}–${trace.basalEnd} · Teto ${trace.ceilingStart}–${trace.ceilingEnd}`
                                : "Manual"}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            <section className="space-y-3">
              <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                Domínios e ABC
              </h3>
              <div className="overflow-x-auto rounded-md border">
                <table className="w-full text-left text-sm">
                  <caption className="sr-only">Escores de domínio e ABC</caption>
                  <thead className="bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
                    <tr>
                      <th scope="col" className="px-3 py-2 font-medium">
                        Escore
                      </th>
                      <th scope="col" className="px-3 py-2 font-medium">
                        Resultado
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {domains.map((draft) => (
                      <tr key={draft.code} className="border-t">
                        <th scope="row" className="px-3 py-2 font-normal">
                          {domainLabel(draft.code)}
                        </th>
                        <td className="px-3 py-2">{standardScoreSummary(draft)}</td>
                      </tr>
                    ))}
                    <tr className="border-t">
                      <th scope="row" className="px-3 py-2 font-normal">
                        ABC
                      </th>
                      <td className="px-3 py-2">{standardScoreSummary(abc)}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>

            <section className="space-y-2">
              <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                Complementares
              </h3>
              <div className="space-y-1 rounded-md border px-4 py-3 text-sm">
                <p>
                  <span className="text-muted-foreground">Internalizantes: </span>
                  {maladaptive.internalizing || "não informado"}
                </p>
                <p>
                  <span className="text-muted-foreground">Externalizantes: </span>
                  {maladaptive.externalizing || "não informado"}
                </p>
                <p className="whitespace-pre-wrap">
                  <span className="text-muted-foreground">Itens críticos: </span>
                  {maladaptive.criticalItems.trim() || "não informado"}
                </p>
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
                  id="vineland-conversion-verified"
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
                    errors.conversion_verified ? "vineland-conversion-error" : undefined
                  }
                />
                <span>
                  Confirmo que conferi todas as conversões (escala v, domínios, ABC, percentis,
                  intervalos, idade equivalente e GSV) nas tabelas normativas oficiais da edição
                  licenciada do Vineland-3.
                </span>
              </label>
              <FieldError id="vineland-conversion-error">{errors.conversion_verified}</FieldError>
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
