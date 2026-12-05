"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldHint } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { apiFromBrowser } from "@/lib/api/browser";
import { ApiError, validationMessages } from "@/lib/api/client";
import type { ClinicalDocument, DocumentSections, DocumentTemplate } from "@/lib/api/types";
import {
  DOCUMENT_SECTION_FIELDS,
  EMPTY_DOCUMENT_SECTIONS,
  documentTypeLabel,
} from "@/lib/clinical";
import {
  validateDocumentDate,
  validateDocumentSection,
  validatePlace,
} from "@/lib/validation/clinical";

interface DocumentFormProps {
  organizationId: string;
  caseId: string;
  patientName: string;
  templates: DocumentTemplate[];
}

export function DocumentForm({
  organizationId,
  caseId,
  patientName,
  templates,
}: DocumentFormProps) {
  const router = useRouter();
  const [templateId, setTemplateId] = useState(templates[0]?.id ?? "");
  const [title, setTitle] = useState("");
  const [place, setPlace] = useState("");
  const [documentDate, setDocumentDate] = useState("");
  const [sections, setSections] = useState<DocumentSections>(EMPTY_DOCUMENT_SECTIONS);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  function updateSection(key: keyof DocumentSections, value: string) {
    setSections((current) => ({ ...current, [key]: value }));
  }

  function validate(): boolean {
    const next: Record<string, string> = {};
    if (!templateId) {
      next.template_id = "Selecione um modelo de documento.";
    }
    const placeError = validatePlace(place);
    const dateError = validateDocumentDate(documentDate);
    if (placeError) next.place = placeError;
    if (dateError) next.date = dateError;
    for (const field of DOCUMENT_SECTION_FIELDS) {
      if (field.key === "referencias") {
        continue;
      }
      const message = validateDocumentSection(field.label, sections[field.key]);
      if (message) next[field.key] = message;
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (!validate()) {
      return;
    }

    setPending(true);
    try {
      const created = await apiFromBrowser<ClinicalDocument>(
        `/organizations/${organizationId}/documents`,
        {
          method: "POST",
          body: {
            case_id: caseId,
            template_id: templateId,
            title: title.trim() || null,
            content: {
              sections,
              place: place.trim(),
              date: documentDate,
            },
          },
        },
      );
      router.push(`/app/documents/${created.id}`);
      router.refresh();
    } catch (caught) {
      if (caught instanceof ApiError) {
        const messages = validationMessages(caught);
        setError(messages[0] ?? caught.message);
      } else {
        setError("Não foi possível criar o documento. Tente novamente.");
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="space-y-6" onSubmit={handleSubmit} noValidate>
      {error ? <Alert tone="error">{error}</Alert> : null}

      <div className="grid gap-4 sm:grid-cols-2">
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
            {templates.map((template) => (
              <option key={template.id} value={template.id}>
                {documentTypeLabel(template.document_type)} — {template.name} (v{template.version})
              </option>
            ))}
          </Select>
          <FieldError id="document-template-error">{errors.template_id}</FieldError>
        </Field>

        <Field>
          <Label htmlFor="document-title">Título (opcional)</Label>
          <Input
            id="document-title"
            name="title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            maxLength={200}
            placeholder={`Laudo — ${patientName}`}
          />
        </Field>
      </div>

      {DOCUMENT_SECTION_FIELDS.map((field) => (
        <Field key={field.key}>
          <Label htmlFor={`document-${field.key}`}>{field.label}</Label>
          <textarea
            id={`document-${field.key}`}
            name={field.key}
            value={sections[field.key]}
            onChange={(event) => updateSection(field.key, event.target.value)}
            aria-invalid={Boolean(errors[field.key])}
            aria-describedby={
              errors[field.key] ? `document-${field.key}-error` : `document-${field.key}-hint`
            }
            rows={field.key === "referencias" ? 3 : 5}
            maxLength={20_000}
            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-invalid:border-destructive"
          />
          {errors[field.key] ? (
            <FieldError id={`document-${field.key}-error`}>{errors[field.key]}</FieldError>
          ) : (
            <FieldHint id={`document-${field.key}-hint`}>{field.hint}</FieldHint>
          )}
        </Field>
      ))}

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

      <div className="rounded-md border border-amber-600/30 bg-amber-50 px-4 py-3 text-sm text-amber-900">
        Este laudo é demonstrativo: usa dados sintéticos, não é assinado, aprovado ou entregue e não
        substitui a revisão do profissional.
      </div>

      <Button type="submit" disabled={pending}>
        {pending ? (
          <>
            <Loader2 aria-hidden="true" className="animate-spin" />
            Gerando rascunho...
          </>
        ) : (
          "Criar rascunho do laudo"
        )}
      </Button>
    </form>
  );
}
