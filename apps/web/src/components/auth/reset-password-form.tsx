"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldHint } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { translateAuthError } from "@/lib/auth/messages";
import { validatePassword, validatePasswordConfirmation } from "@/lib/validation/auth";
import { createClient } from "@/lib/supabase/client";

export function ResetPasswordForm() {
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [errors, setErrors] = useState<{ password?: string; confirmation?: string }>({});
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const nextErrors = {
      password: validatePassword(password) ?? undefined,
      confirmation: validatePasswordConfirmation(password, confirmation) ?? undefined,
    };
    setErrors(nextErrors);
    if (Object.values(nextErrors).some(Boolean)) {
      return;
    }

    setPending(true);
    const supabase = createClient();
    const { error: updateError } = await supabase.auth.updateUser({ password });
    setPending(false);

    if (updateError) {
      setError(translateAuthError(updateError.message));
      return;
    }

    setDone(true);
  }

  if (done) {
    return (
      <div className="space-y-6">
        <div className="space-y-2">
          <h1 className="text-2xl font-semibold tracking-tight">Senha atualizada</h1>
          <p className="text-sm text-muted-foreground">
            Sua nova senha já está ativa. Entre para continuar o atendimento.
          </p>
        </div>
        <Button asChild className="w-full">
          <Link href="/app">Ir para o painel</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight">Definir nova senha</h1>
        <p className="text-sm text-muted-foreground">
          Escolha uma senha nova para acessar sua conta.
        </p>
      </div>

      {error ? <Alert tone="error">{error}</Alert> : null}

      <form className="space-y-4" onSubmit={handleSubmit} noValidate>
        <Field>
          <Label htmlFor="new-password">Nova senha</Label>
          <Input
            id="new-password"
            name="password"
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            aria-invalid={Boolean(errors.password)}
            aria-describedby={errors.password ? "new-password-error" : "new-password-hint"}
            required
          />
          {errors.password ? (
            <FieldError id="new-password-error">{errors.password}</FieldError>
          ) : (
            <FieldHint id="new-password-hint">Use pelo menos 8 caracteres.</FieldHint>
          )}
        </Field>

        <Field>
          <Label htmlFor="new-password-confirmation">Confirmar nova senha</Label>
          <Input
            id="new-password-confirmation"
            name="confirmation"
            type="password"
            autoComplete="new-password"
            value={confirmation}
            onChange={(event) => setConfirmation(event.target.value)}
            aria-invalid={Boolean(errors.confirmation)}
            aria-describedby={errors.confirmation ? "new-password-confirmation-error" : undefined}
            required
          />
          <FieldError id="new-password-confirmation-error">{errors.confirmation}</FieldError>
        </Field>

        <Button type="submit" className="w-full" disabled={pending}>
          {pending ? (
            <>
              <Loader2 aria-hidden="true" className="animate-spin" />
              Atualizando...
            </>
          ) : (
            "Atualizar senha"
          )}
        </Button>
      </form>
    </div>
  );
}
