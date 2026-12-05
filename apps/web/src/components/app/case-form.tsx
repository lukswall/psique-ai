"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldError } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiFromBrowser } from "@/lib/api/browser";
import { ApiError, validationMessages } from "@/lib/api/client";
import type { ClinicalCase } from "@/lib/api/types";
import { validateCaseTitle } from "@/lib/validation/clinical";

interface CaseFormProps {
  organizationId: string;
  patientId: string;
}

export function CaseForm({ organizationId, patientId }: CaseFormProps) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const titleError = validateCaseTitle(title);
    if (titleError) {
      setFieldError(titleError);
      return;
    }
    setFieldError(null);
    setPending(true);

    try {
      const created = await apiFromBrowser<ClinicalCase>(`/organizations/${organizationId}/cases`, {
        method: "POST",
        body: { patient_id: patientId, title: title.trim() },
      });
      router.push(`/app/cases/${created.id}`);
      router.refresh();
    } catch (caught) {
      if (caught instanceof ApiError) {
        const messages = validationMessages(caught);
        setError(messages[0] ?? caught.message);
      } else {
        setError("Não foi possível abrir o caso. Tente novamente.");
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="space-y-4" onSubmit={handleSubmit} noValidate>
      {error ? <Alert tone="error">{error}</Alert> : null}

      <Field>
        <Label htmlFor="case-title">Título do caso</Label>
        <Input
          id="case-title"
          name="title"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          aria-invalid={Boolean(fieldError)}
          aria-describedby={fieldError ? "case-title-error" : undefined}
          placeholder="Ex.: Avaliação neuropsicológica inicial"
          required
        />
        <FieldError id="case-title-error">{fieldError}</FieldError>
      </Field>

      <Button type="submit" disabled={pending}>
        {pending ? (
          <>
            <Loader2 aria-hidden="true" className="animate-spin" />
            Abrindo caso...
          </>
        ) : (
          "Abrir caso"
        )}
      </Button>
    </form>
  );
}
