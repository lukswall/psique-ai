"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Check, ChevronLeft, ChevronRight, Loader2, Pencil } from "lucide-react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldHint } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { ApiError, validationMessages } from "@/lib/api/client";
import type { DocumentSections, DocumentTemplate } from "@/lib/api/types";
import {
  DOCUMENT_SECTION_FIELDS,
  EMPTY_DOCUMENT_SECTIONS,
  documentTypeLabel,
} from "@/lib/clinical";
import {
  validateDocumentDate,
  validateDocumentSection,
  validateDocumentTitle,
  validatePlace,
} from "@/lib/validation/clinical";
import { cn } from "@/lib/utils";

export interface DocumentWizardValues {
  templateId: string;
  title: string;
  place: string;
  date: string;
  sections: DocumentSections;
}

interface DocumentWizardProps {
  mode: "create" | "edit";
  patientName: string;
  templates?: DocumentTemplate[];
  initialTitle?: string;
  initialPlace?: string;
  initialDate?: string;
  initialSections?: DocumentSections;
  submitLabel: string;
  pendingLabel: string;
  genericErrorMessage: string;
  successMessage?: string;
  onSubmit: (values: DocumentWizardValues) => Promise<void>;
}

type WizardStep =
  | {
      kind: "identification";
      label: string;
      title: string;
      description: string;
    }
  | {
      kind: "section";
      key: keyof DocumentSections;
      label: string;
      title: string;
      hint: string;
    }
  | {
      kind: "review";
      label: string;
      title: string;
      description: string;
    };

const WIZARD_STEPS: WizardStep[] = [
  {
    kind: "identification",
    label: "Identificação",
    title: "Identificação do laudo",
    description:
      "Defina o modelo e o título. O modelo e a versão escolhidos ficam fixados no documento.",
  },
  ...DOCUMENT_SECTION_FIELDS.map((field): WizardStep => ({
    kind: "section",
    key: field.key,
    label: field.stepLabel,
    title: field.label,
    hint: field.hint,
  })),
  {
    kind: "review",
    label: "Revisão",
    title: "Revisão e fechamento",
    description: "Confira o conteúdo de cada etapa e informe o local e a data antes de concluir.",
  },
];

const LAST_STEP = WIZARD_STEPS.length - 1;

function errorKeysForStep(step: WizardStep, mode: DocumentWizardProps["mode"]): string[] {
  if (step.kind === "identification") {
    return mode === "create" ? ["template_id", "title"] : ["title"];
  }
  if (step.kind === "section") {
    return [step.key];
  }
  return ["place", "date"];
}

export function DocumentWizard({
  mode,
  patientName,
  templates,
  initialTitle = "",
  initialPlace = "",
  initialDate = "",
  initialSections = EMPTY_DOCUMENT_SECTIONS,
  submitLabel,
  pendingLabel,
  genericErrorMessage,
  successMessage,
  onSubmit,
}: DocumentWizardProps) {
  const [templateId, setTemplateId] = useState(templates?.[0]?.id ?? "");
  const [title, setTitle] = useState(initialTitle);
  const [place, setPlace] = useState(initialPlace);
  const [documentDate, setDocumentDate] = useState(initialDate);
  const [sections, setSections] = useState<DocumentSections>(initialSections);
  const [step, setStep] = useState(0);
  const [furthestStep, setFurthestStep] = useState(0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [stepError, setStepError] = useState(false);
  const [saved, setSaved] = useState(false);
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

  const currentStep = WIZARD_STEPS[step];
  const selectedTemplate = templates?.find((template) => template.id === templateId);

  function updateSection(key: keyof DocumentSections, value: string) {
    setSections((current) => ({ ...current, [key]: value }));
  }

  function validateIdentificationStep(): Record<string, string> {
    const next: Record<string, string> = {};
    if (mode === "create" && !templateId) {
      next.template_id = "Selecione um modelo de documento.";
    }
    const titleError = validateDocumentTitle(title);
    if (titleError) {
      next.title = titleError;
    }
    return next;
  }

  function validateSectionStep(stepToValidate: Extract<WizardStep, { kind: "section" }>) {
    if (stepToValidate.key === "referencias") {
      return {};
    }
    const message = validateDocumentSection(stepToValidate.title, sections[stepToValidate.key]);
    return message ? { [stepToValidate.key]: message } : {};
  }

  function validateReviewStep(): Record<string, string> {
    const next: Record<string, string> = {};
    const placeError = validatePlace(place);
    const dateError = validateDocumentDate(documentDate);
    if (placeError) {
      next.place = placeError;
    }
    if (dateError) {
      next.date = dateError;
    }
    return next;
  }

  function validateCurrentStep(): Record<string, string> {
    if (currentStep.kind === "identification") {
      return validateIdentificationStep();
    }
    if (currentStep.kind === "section") {
      return validateSectionStep(currentStep);
    }
    return validateReviewStep();
  }

  function validateAllSteps(): Record<string, string> {
    const next = { ...validateIdentificationStep(), ...validateReviewStep() };
    for (const field of DOCUMENT_SECTION_FIELDS) {
      if (field.key === "referencias") {
        continue;
      }
      const message = validateDocumentSection(field.label, sections[field.key]);
      if (message) {
        next[field.key] = message;
      }
    }
    return next;
  }

  function firstStepWithErrors(nextErrors: Record<string, string>): number {
    const index = WIZARD_STEPS.findIndex((item) =>
      errorKeysForStep(item, mode).some((key) => Boolean(nextErrors[key])),
    );
    return index === -1 ? step : index;
  }

  function goToStep(index: number) {
    if (index < 0 || index > LAST_STEP) {
      return;
    }
    if (mode === "create" && index > furthestStep) {
      return;
    }
    setStep(index);
    setFurthestStep((value) => Math.max(value, index));
    setError(null);
    setSaved(false);
    setStepError(false);
  }

  function handleNext() {
    setError(null);
    setSaved(false);
    const nextErrors = validateCurrentStep();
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
    setSaved(false);
    setStepError(false);
    setErrors({});
    setStep((value) => Math.max(0, value - 1));
  }

  async function submit() {
    setError(null);
    setSaved(false);
    const nextErrors = validateAllSteps();
    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      setStepError(true);
      setStep(firstStepWithErrors(nextErrors));
      return;
    }

    setErrors({});
    setStepError(false);
    setPending(true);
    try {
      await onSubmit({
        templateId,
        title: title.trim(),
        place: place.trim(),
        date: documentDate,
        sections,
      });
      if (successMessage) {
        setSaved(true);
      }
    } catch (caught) {
      if (caught instanceof ApiError) {
        const messages = validationMessages(caught);
        setError(messages[0] ?? caught.message);
      } else {
        setError(genericErrorMessage);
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

  const progress = Math.round(((step + 1) / WIZARD_STEPS.length) * 100);
  const isReview = currentStep.kind === "review";

  return (
    <form className="space-y-6" onSubmit={handleFormSubmit} noValidate>
      <div className="space-y-4">
        <p className="text-sm text-muted-foreground">
          Paciente <span className="font-medium text-foreground">{patientName}</span>. Preencha uma
          etapa por vez;{" "}
          {mode === "create"
            ? "o rascunho é criado ao concluir a revisão."
            : "a nova versão é salva ao concluir a revisão."}
        </p>

        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-medium">
              Etapa {step + 1} de {WIZARD_STEPS.length} · {currentStep.label}
            </p>
            <p className="text-xs text-muted-foreground">{progress}% concluído</p>
          </div>
          <div
            role="progressbar"
            aria-label="Progresso do laudo"
            aria-valuemin={1}
            aria-valuemax={WIZARD_STEPS.length}
            aria-valuenow={step + 1}
            className="h-2 overflow-hidden rounded-full bg-muted"
          >
            <div
              className="h-full rounded-full bg-primary transition-[width]"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>

        <nav aria-label="Etapas do laudo">
          <ol className="flex flex-wrap gap-2">
            {WIZARD_STEPS.map((item, index) => {
              const isCurrent = index === step;
              const isCompleted = index < furthestStep && !isCurrent;
              const canNavigate = mode === "edit" || index <= furthestStep;
              const chipClasses =
                "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors";

              if (isCurrent) {
                return (
                  <li key={item.label}>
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
                  <li key={item.label}>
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
                <li key={item.label}>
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
      {saved && successMessage ? <Alert tone="success">{successMessage}</Alert> : null}

      <div className="space-y-5">
        <div className="space-y-1">
          <h2
            id="document-step-title"
            ref={headingRef}
            tabIndex={-1}
            className="text-lg font-semibold tracking-tight outline-none"
          >
            {currentStep.title}
          </h2>
          <p className="text-sm text-muted-foreground">
            {currentStep.kind === "section"
              ? "Preencha este bloco e avance para a próxima etapa."
              : currentStep.kind === "identification" && mode === "edit"
                ? "O modelo e a versão do template são preservados nesta edição. Ajuste o título se necessário."
                : currentStep.description}
          </p>
        </div>

        {currentStep.kind === "identification" ? (
          <div className="space-y-4">
            {mode === "create" ? (
              <Field>
                <Label htmlFor="document-template">Modelo demonstrativo</Label>
                <Select
                  id="document-template"
                  name="template_id"
                  value={templateId}
                  onChange={(event) => setTemplateId(event.target.value)}
                  aria-invalid={Boolean(errors.template_id)}
                  aria-describedby={errors.template_id ? "document-template-error" : undefined}
                  required
                >
                  {templates?.map((template) => (
                    <option key={template.id} value={template.id}>
                      {documentTypeLabel(template.document_type)} — {template.name} (v
                      {template.version})
                    </option>
                  ))}
                </Select>
                <FieldError id="document-template-error">{errors.template_id}</FieldError>
              </Field>
            ) : null}

            <Field>
              <Label htmlFor="document-title">Título (opcional)</Label>
              <Input
                id="document-title"
                name="title"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                maxLength={200}
                placeholder={`Laudo — ${patientName}`}
                aria-invalid={Boolean(errors.title)}
                aria-describedby={errors.title ? "document-title-error" : undefined}
              />
              <FieldError id="document-title-error">{errors.title}</FieldError>
            </Field>
          </div>
        ) : null}

        {currentStep.kind === "section" ? (
          <Field>
            <Label htmlFor={`document-${currentStep.key}`}>{currentStep.title}</Label>
            <textarea
              id={`document-${currentStep.key}`}
              name={currentStep.key}
              value={sections[currentStep.key]}
              onChange={(event) => updateSection(currentStep.key, event.target.value)}
              aria-invalid={Boolean(errors[currentStep.key])}
              aria-describedby={
                errors[currentStep.key]
                  ? `document-${currentStep.key}-error`
                  : `document-${currentStep.key}-hint`
              }
              rows={currentStep.key === "referencias" ? 4 : 7}
              maxLength={20_000}
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-invalid:border-destructive"
            />
            {errors[currentStep.key] ? (
              <FieldError id={`document-${currentStep.key}-error`}>
                {errors[currentStep.key]}
              </FieldError>
            ) : (
              <FieldHint id={`document-${currentStep.key}-hint`}>{currentStep.hint}</FieldHint>
            )}
          </Field>
        ) : null}

        {currentStep.kind === "review" ? (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field>
                <Label htmlFor="document-place">Local</Label>
                <Input
                  id="document-place"
                  name="place"
                  value={place}
                  onChange={(event) => setPlace(event.target.value)}
                  aria-invalid={Boolean(errors.place)}
                  aria-describedby={errors.place ? "document-place-error" : undefined}
                  placeholder="São Paulo"
                  required
                />
                <FieldError id="document-place-error">{errors.place}</FieldError>
              </Field>

              <Field>
                <Label htmlFor="document-date">Data do documento</Label>
                <Input
                  id="document-date"
                  name="date"
                  type="date"
                  value={documentDate}
                  onChange={(event) => setDocumentDate(event.target.value)}
                  aria-invalid={Boolean(errors.date)}
                  aria-describedby={errors.date ? "document-date-error" : undefined}
                  required
                />
                <FieldError id="document-date-error">{errors.date}</FieldError>
              </Field>
            </div>

            <div className="space-y-1 rounded-md border bg-muted/30 px-4 py-3 text-sm">
              <p>
                <span className="text-muted-foreground">Paciente: </span>
                {patientName}
              </p>
              <p>
                <span className="text-muted-foreground">Título: </span>
                {title.trim() ||
                  (mode === "create" ? "Título automático" : "Título atual preservado")}
              </p>
              <p>
                <span className="text-muted-foreground">Modelo: </span>
                {mode === "create"
                  ? selectedTemplate
                    ? `${documentTypeLabel(selectedTemplate.document_type)} — ${selectedTemplate.name} (v${selectedTemplate.version})`
                    : "Modelo selecionado"
                  : "Modelo e versão preservados"}
              </p>
            </div>

            <div className="space-y-3">
              <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                Conteúdo revisado
              </h3>
              <div className="space-y-3">
                {DOCUMENT_SECTION_FIELDS.map((field) => {
                  const sectionIndex = WIZARD_STEPS.findIndex(
                    (item) => item.kind === "section" && item.key === field.key,
                  );
                  return (
                    <div key={field.key} className="space-y-1 rounded-md border px-4 py-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h4 className="text-sm font-semibold">{field.label}</h4>
                        <Button
                          type="button"
                          variant="link"
                          size="sm"
                          onClick={() => goToStep(sectionIndex)}
                          aria-label={`Editar ${field.label}`}
                          className="h-auto px-0"
                        >
                          <Pencil aria-hidden="true" />
                          Editar
                        </Button>
                      </div>
                      <p className="whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
                        {sections[field.key].trim() || "Não informado."}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="rounded-md border border-amber-600/30 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              Este laudo é demonstrativo: usa dados sintéticos, não é assinado, aprovado ou entregue
              e não substitui a revisão do profissional.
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
                {pendingLabel}
              </>
            ) : (
              submitLabel
            )}
          </Button>
        ) : (
          <Button type="button" onClick={handleNext} disabled={pending}>
            {step === LAST_STEP - 1 ? "Revisar laudo" : "Avançar"}
            <ChevronRight aria-hidden="true" />
          </Button>
        )}
      </div>
    </form>
  );
}
