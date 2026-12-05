"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldHint } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiFromBrowser } from "@/lib/api/browser";
import { ApiError, validationMessages } from "@/lib/api/client";
import type { ClinicalDocument, DocumentSections } from "@/lib/api/types";
import { DOCUMENT_SECTION_FIELDS } from "@/lib/clinical";
import {
  validateDocumentDate,
  validateDocumentSection,
  validatePlace,
} from "@/lib/validation/clinical";

interface DocumentEditFormProps {
  organizationId: string;
  document: ClinicalDocument;
}

export function DocumentEditForm({ organizationId, document }: DocumentEditFormProps) {
  const router = useRouter();
  const content = document.current_version.content;
  const [title, setTitle] = useState(document.title);
  const [place, setPlace] = useState(content.place);
  const [documentDate, setDocumentDate] = useState(content.date);
  const [sections, setSections] = useState<DocumentSections>(content.sections);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, setPending] = useState(false);

  function updateSection(key: keyof DocumentSections, value: string) {
    setSections((current) => ({ ...current, [key]: value }));
  }

  function validate(): boolean {
    const next: Record<string, string> = {};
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
    setSaved(false);
    if (!validate()) {
      return;
    }

    setPending(true);
    try {
      await apiFromBrowser<ClinicalDocument>(
        `/organizations/${organizationId}/documents/${document.id}`,
        {
          method: "PATCH",
          body: {
            title: title.trim() || null,
            content: {
              sections,
              place: place.trim(),
              date: documentDate,
            },
          },
        },
      );
      setSaved(true);
      router.refresh();
    } catch (caught) {
      if (caught instanceof ApiError) {
        const messages = validationMessages(caught);
        setError(messages[0] ?? caught.message);
      } else {
        setError("Não foi possível salvar a nova versão. Tente novamente.");
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="space-y-6" onSubmit={handleSubmit} noValidate>
      {error ? <Alert tone="error">{error}</Alert> : null}
      {saved ? (
        <Alert tone="success">
          Nova versão salva. O documento anterior permanece preservado no histórico.
        </Alert>
      ) : null}

      <Field>
        <Label htmlFor="edit-title">Título</Label>
        <Input
          id="edit-title"
          name="title"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          maxLength={200}
        />
      </Field>

      {DOCUMENT_SECTION_FIELDS.map((field) => (
        <Field key={field.key}>
          <Label htmlFor={`edit-${field.key}`}>{field.label}</Label>
          <textarea
            id={`edit-${field.key}`}
            name={field.key}
            value={sections[field.key]}
            onChange={(event) => updateSection(field.key, event.target.value)}
            aria-invalid={Boolean(errors[field.key])}
            aria-describedby={
              errors[field.key] ? `edit-${field.key}-error` : `edit-${field.key}-hint`
            }
            rows={field.key === "referencias" ? 3 : 5}
            maxLength={20_000}
            className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 aria-invalid:border-destructive"
          />
          {errors[field.key] ? (
            <FieldError id={`edit-${field.key}-error`}>{errors[field.key]}</FieldError>
          ) : (
            <FieldHint id={`edit-${field.key}-hint`}>{field.hint}</FieldHint>
          )}
        </Field>
      ))}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field>
          <Label htmlFor="edit-place">Local</Label>
          <Input
            id="edit-place"
            name="place"
            value={place}
            onChange={(event) => setPlace(event.target.value)}
            aria-invalid={Boolean(errors.place)}
            aria-describedby={errors.place ? "edit-place-error" : undefined}
            required
          />
          <FieldError id="edit-place-error">{errors.place}</FieldError>
        </Field>

        <Field>
          <Label htmlFor="edit-date">Data do documento</Label>
          <Input
            id="edit-date"
            name="date"
            type="date"
            value={documentDate}
            onChange={(event) => setDocumentDate(event.target.value)}
            aria-invalid={Boolean(errors.date)}
            aria-describedby={errors.date ? "edit-date-error" : undefined}
            required
          />
          <FieldError id="edit-date-error">{errors.date}</FieldError>
        </Field>
      </div>

      <Button type="submit" disabled={pending}>
        {pending ? (
          <>
            <Loader2 aria-hidden="true" className="animate-spin" />
            Salvando nova versão...
          </>
        ) : (
          "Salvar nova versão"
        )}
      </Button>
    </form>
  );
}
