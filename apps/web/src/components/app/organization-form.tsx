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
import type { Organization } from "@/lib/api/types";
import { validateOrganizationName } from "@/lib/validation/auth";

export function OrganizationForm({
  organizationId,
  defaultName,
}: {
  organizationId: string;
  defaultName: string;
}) {
  const router = useRouter();
  const [name, setName] = useState(defaultName);
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSaved(false);

    const nameError = validateOrganizationName(name);
    if (nameError) {
      setFieldError(nameError);
      return;
    }
    setFieldError(null);
    setPending(true);

    try {
      await apiFromBrowser<Organization>(`/organizations/${organizationId}`, {
        method: "PATCH",
        body: { name: name.trim() },
      });
      setSaved(true);
      router.refresh();
    } catch (caught) {
      if (caught instanceof ApiError) {
        const messages = validationMessages(caught);
        setError(messages[0] ?? caught.message);
      } else {
        setError("Não foi possível salvar as alterações. Tente novamente.");
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="space-y-4" onSubmit={handleSubmit} noValidate>
      {error ? <Alert tone="error">{error}</Alert> : null}
      {saved ? <Alert tone="success">Nome da organização atualizado.</Alert> : null}

      <Field>
        <Label htmlFor="organization-name-settings">Nome da organização</Label>
        <Input
          id="organization-name-settings"
          name="name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          aria-invalid={Boolean(fieldError)}
          aria-describedby={fieldError ? "organization-name-settings-error" : undefined}
          required
        />
        <FieldError id="organization-name-settings-error">{fieldError}</FieldError>
      </Field>

      <Button type="submit" disabled={pending}>
        {pending ? (
          <>
            <Loader2 aria-hidden="true" className="animate-spin" />
            Salvando...
          </>
        ) : (
          "Salvar alterações"
        )}
      </Button>
    </form>
  );
}
