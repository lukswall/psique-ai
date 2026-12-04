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
import type { Organization, UserProfile } from "@/lib/api/types";
import { validateFullName, validateOrganizationName } from "@/lib/validation/auth";
import { UFS, validateCrp } from "@/lib/validation/crp";

interface OnboardingErrors {
  fullName?: string;
  organizationName?: string;
  crp?: string;
}

interface OnboardingFormProps {
  defaultFullName: string;
  email: string;
}

export function OnboardingForm({ defaultFullName, email }: OnboardingFormProps) {
  const router = useRouter();
  const [fullName, setFullName] = useState(defaultFullName);
  const [organizationName, setOrganizationName] = useState("");
  const [crpNumber, setCrpNumber] = useState("");
  const [crpUf, setCrpUf] = useState("");
  const [errors, setErrors] = useState<OnboardingErrors>({});
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const nextErrors: OnboardingErrors = {
      fullName: validateFullName(fullName) ?? undefined,
      organizationName: validateOrganizationName(organizationName) ?? undefined,
      crp: validateCrp(crpNumber, crpUf) ?? undefined,
    };
    setErrors(nextErrors);
    if (Object.values(nextErrors).some(Boolean)) {
      return;
    }

    setPending(true);

    try {
      await apiFromBrowser<UserProfile>("/me", {
        method: "PATCH",
        body: {
          full_name: fullName.trim(),
          crp_number: crpNumber.replace(/\D/g, ""),
          crp_uf: crpUf,
        },
      });

      await apiFromBrowser<Organization>("/organizations", {
        method: "POST",
        body: {
          name: organizationName.trim(),
          crp_number: crpNumber.replace(/\D/g, ""),
          crp_uf: crpUf,
        },
      });

      router.replace("/app");
      router.refresh();
    } catch (caught) {
      if (caught instanceof ApiError) {
        const messages = validationMessages(caught);
        setError(messages[0] ?? caught.message);
      } else {
        setError(
          caught instanceof Error
            ? caught.message
            : "Não foi possível concluir a configuração. Tente novamente.",
        );
      }
      setPending(false);
    }
  }

  return (
    <form className="space-y-5" onSubmit={handleSubmit} noValidate>
      <div className="space-y-1">
        <h2 className="text-lg font-semibold tracking-tight">Seus dados e sua organização</h2>
        <p className="text-sm text-muted-foreground">
          A conta será vinculada a <strong>{email}</strong>.
        </p>
      </div>

      {error ? <Alert tone="error">{error}</Alert> : null}

      <Field>
        <Label htmlFor="onboarding-name">Nome completo</Label>
        <Input
          id="onboarding-name"
          name="fullName"
          autoComplete="name"
          value={fullName}
          onChange={(event) => setFullName(event.target.value)}
          aria-invalid={Boolean(errors.fullName)}
          aria-describedby={errors.fullName ? "onboarding-name-error" : undefined}
          required
        />
        <FieldError id="onboarding-name-error">{errors.fullName}</FieldError>
      </Field>

      <Field>
        <Label htmlFor="organization-name">Nome da organização</Label>
        <Input
          id="organization-name"
          name="organizationName"
          value={organizationName}
          onChange={(event) => setOrganizationName(event.target.value)}
          aria-invalid={Boolean(errors.organizationName)}
          aria-describedby={
            errors.organizationName ? "organization-name-error" : "organization-name-hint"
          }
          placeholder="Ex.: Clínica Aurora"
          required
        />
        {errors.organizationName ? (
          <FieldError id="organization-name-error">{errors.organizationName}</FieldError>
        ) : (
          <FieldHint id="organization-name-hint">
            Pode ser o nome do consultório ou da clínica.
          </FieldHint>
        )}
      </Field>

      <div className="grid gap-4 sm:grid-cols-[1fr_120px]">
        <Field>
          <Label htmlFor="crp-number">Número do CRP</Label>
          <Input
            id="crp-number"
            name="crpNumber"
            inputMode="numeric"
            value={crpNumber}
            onChange={(event) => setCrpNumber(event.target.value)}
            aria-invalid={Boolean(errors.crp)}
            aria-describedby={errors.crp ? "crp-error" : "crp-hint"}
            placeholder="Ex.: 12345"
            required
          />
          {errors.crp ? (
            <FieldError id="crp-error">{errors.crp}</FieldError>
          ) : (
            <FieldHint id="crp-hint">De 4 a 6 dígitos.</FieldHint>
          )}
        </Field>

        <Field>
          <Label htmlFor="crp-uf">UF</Label>
          <Select
            id="crp-uf"
            name="crpUf"
            value={crpUf}
            onChange={(event) => setCrpUf(event.target.value)}
            aria-invalid={Boolean(errors.crp)}
            required
          >
            <option value="">UF</option>
            {UFS.map((uf) => (
              <option key={uf} value={uf}>
                {uf}
              </option>
            ))}
          </Select>
        </Field>
      </div>

      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? (
          <>
            <Loader2 aria-hidden="true" className="animate-spin" />
            Criando organização...
          </>
        ) : (
          "Criar organização"
        )}
      </Button>
    </form>
  );
}
