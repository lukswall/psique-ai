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
import type { Patient } from "@/lib/api/types";
import {
  validateBirthDate,
  validateOptionalEmail,
  validatePatientName,
} from "@/lib/validation/clinical";

interface PatientFormProps {
  organizationId: string;
}

export function PatientForm({ organizationId }: PatientFormProps) {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  function validate(): boolean {
    const next: Record<string, string> = {};
    const nameError = validatePatientName(fullName);
    const birthError = validateBirthDate(birthDate);
    const emailError = validateOptionalEmail(email);
    if (nameError) next.full_name = nameError;
    if (birthError) next.birth_date = birthError;
    if (emailError) next.email = emailError;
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
      const patient = await apiFromBrowser<Patient>(`/organizations/${organizationId}/patients`, {
        method: "POST",
        body: {
          full_name: fullName.trim(),
          birth_date: birthDate,
          email: email.trim() || null,
          phone: phone.trim() || null,
        },
      });
      router.push(`/app/patients/${patient.id}`);
      router.refresh();
    } catch (caught) {
      if (caught instanceof ApiError) {
        const messages = validationMessages(caught);
        setError(messages[0] ?? caught.message);
      } else {
        setError("Não foi possível cadastrar o paciente. Tente novamente.");
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="space-y-4" onSubmit={handleSubmit} noValidate>
      {error ? <Alert tone="error">{error}</Alert> : null}

      <Field>
        <Label htmlFor="patient-name">Nome completo</Label>
        <Input
          id="patient-name"
          name="full_name"
          value={fullName}
          onChange={(event) => setFullName(event.target.value)}
          aria-invalid={Boolean(errors.full_name)}
          aria-describedby={errors.full_name ? "patient-name-error" : undefined}
          autoComplete="off"
          required
        />
        <FieldError id="patient-name-error">{errors.full_name}</FieldError>
      </Field>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field>
          <Label htmlFor="patient-birth-date">Data de nascimento</Label>
          <Input
            id="patient-birth-date"
            name="birth_date"
            type="date"
            value={birthDate}
            onChange={(event) => setBirthDate(event.target.value)}
            aria-invalid={Boolean(errors.birth_date)}
            aria-describedby={errors.birth_date ? "patient-birth-date-error" : undefined}
            required
          />
          <FieldError id="patient-birth-date-error">{errors.birth_date}</FieldError>
        </Field>

        <Field>
          <Label htmlFor="patient-phone">Telefone (opcional)</Label>
          <Input
            id="patient-phone"
            name="phone"
            type="tel"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            maxLength={30}
            aria-invalid={Boolean(errors.phone)}
          />
          <FieldHint>Usado apenas para contato administrativo.</FieldHint>
        </Field>
      </div>

      <Field>
        <Label htmlFor="patient-email">E-mail (opcional)</Label>
        <Input
          id="patient-email"
          name="email"
          type="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          aria-invalid={Boolean(errors.email)}
          aria-describedby={errors.email ? "patient-email-error" : "patient-email-hint"}
          autoComplete="off"
        />
        {errors.email ? (
          <FieldError id="patient-email-error">{errors.email}</FieldError>
        ) : (
          <FieldHint id="patient-email-hint">
            Não enviamos documentos por e-mail nesta etapa.
          </FieldHint>
        )}
      </Field>

      <Button type="submit" disabled={pending}>
        {pending ? (
          <>
            <Loader2 aria-hidden="true" className="animate-spin" />
            Cadastrando...
          </>
        ) : (
          "Cadastrar paciente"
        )}
      </Button>
    </form>
  );
}
