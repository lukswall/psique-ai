"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Loader2 } from "lucide-react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldHint } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { translateAuthError } from "@/lib/auth/messages";
import {
  validateEmail,
  validateFullName,
  validatePassword,
  validatePasswordConfirmation,
} from "@/lib/validation/auth";
import { createClient } from "@/lib/supabase/client";

interface SignupErrors {
  fullName?: string;
  email?: string;
  password?: string;
  confirmation?: string;
}

export function SignupForm() {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [errors, setErrors] = useState<SignupErrors>({});
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [emailSent, setEmailSent] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const nextErrors: SignupErrors = {
      fullName: validateFullName(fullName) ?? undefined,
      email: validateEmail(email) ?? undefined,
      password: validatePassword(password) ?? undefined,
      confirmation: validatePasswordConfirmation(password, confirmation) ?? undefined,
    };
    setErrors(nextErrors);
    if (Object.values(nextErrors).some(Boolean)) {
      return;
    }

    setPending(true);
    const supabase = createClient();
    const { data, error: signUpError } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: { full_name: fullName.trim() },
        emailRedirectTo: `${window.location.origin}/auth/callback?next=/app`,
      },
    });
    setPending(false);

    if (signUpError) {
      setError(translateAuthError(signUpError.message));
      return;
    }

    if (data.session) {
      router.replace("/onboarding");
      router.refresh();
      return;
    }

    setEmailSent(true);
  }

  if (emailSent) {
    return (
      <div className="space-y-6">
        <div className="space-y-2">
          <h1 className="text-2xl font-semibold tracking-tight">Confira seu e-mail</h1>
          <p className="text-sm text-muted-foreground">
            Enviamos um link de confirmação para <strong>{email.trim()}</strong>. Abra o link para
            ativar sua conta e continuar o cadastro.
          </p>
        </div>
        <Alert tone="info">
          Não encontrou a mensagem? Verifique a pasta de spam e confirme se o endereço está correto.
        </Alert>
        <Button asChild variant="outline" className="w-full">
          <Link href="/login">Voltar para entrar</Link>
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight">Criar conta</h1>
        <p className="text-sm text-muted-foreground">
          Comece pelo seu cadastro profissional. A organização é criada no próximo passo.
        </p>
      </div>

      {error ? <Alert tone="error">{error}</Alert> : null}

      <form className="space-y-4" onSubmit={handleSubmit} noValidate>
        <Field>
          <Label htmlFor="full-name">Nome completo</Label>
          <Input
            id="full-name"
            name="fullName"
            autoComplete="name"
            value={fullName}
            onChange={(event) => setFullName(event.target.value)}
            aria-invalid={Boolean(errors.fullName)}
            aria-describedby={errors.fullName ? "full-name-error" : undefined}
            required
          />
          <FieldError id="full-name-error">{errors.fullName}</FieldError>
        </Field>

        <Field>
          <Label htmlFor="signup-email">E-mail</Label>
          <Input
            id="signup-email"
            name="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? "signup-email-error" : undefined}
            required
          />
          <FieldError id="signup-email-error">{errors.email}</FieldError>
        </Field>

        <Field>
          <Label htmlFor="signup-password">Senha</Label>
          <Input
            id="signup-password"
            name="password"
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            aria-invalid={Boolean(errors.password)}
            aria-describedby={errors.password ? "signup-password-error" : "signup-password-hint"}
            required
          />
          {errors.password ? (
            <FieldError id="signup-password-error">{errors.password}</FieldError>
          ) : (
            <FieldHint id="signup-password-hint">Use pelo menos 8 caracteres.</FieldHint>
          )}
        </Field>

        <Field>
          <Label htmlFor="signup-confirmation">Confirmar senha</Label>
          <Input
            id="signup-confirmation"
            name="confirmation"
            type="password"
            autoComplete="new-password"
            value={confirmation}
            onChange={(event) => setConfirmation(event.target.value)}
            aria-invalid={Boolean(errors.confirmation)}
            aria-describedby={errors.confirmation ? "signup-confirmation-error" : undefined}
            required
          />
          <FieldError id="signup-confirmation-error">{errors.confirmation}</FieldError>
        </Field>

        <Button type="submit" className="w-full" disabled={pending}>
          {pending ? (
            <>
              <Loader2 aria-hidden="true" className="animate-spin" />
              Criando conta...
            </>
          ) : (
            "Criar conta"
          )}
        </Button>
      </form>

      <FieldHint>
        Já tem conta?{" "}
        <Link href="/login" className="font-medium text-primary underline-offset-4 hover:underline">
          Entrar
        </Link>
      </FieldHint>
    </div>
  );
}
