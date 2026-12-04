"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Check, Copy, Loader2 } from "lucide-react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldHint } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { apiFromBrowser } from "@/lib/api/browser";
import { ApiError, validationMessages } from "@/lib/api/client";
import type { Invite, Role } from "@/lib/api/types";
import { validateEmail } from "@/lib/validation/auth";

export function InviteForm({ organizationId }: { organizationId: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Role>("psychologist");
  const [fieldError, setFieldError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<Invite | null>(null);
  const [copied, setCopied] = useState(false);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setCreated(null);
    setCopied(false);

    const emailError = validateEmail(email);
    if (emailError) {
      setFieldError(emailError);
      return;
    }
    setFieldError(null);
    setPending(true);

    try {
      const invite = await apiFromBrowser<Invite>(`/organizations/${organizationId}/invites`, {
        method: "POST",
        body: { email: email.trim().toLowerCase(), role },
      });
      setCreated(invite);
      setEmail("");
      router.refresh();
    } catch (caught) {
      if (caught instanceof ApiError) {
        const messages = validationMessages(caught);
        setError(messages[0] ?? caught.message);
      } else {
        setError("Não foi possível criar o convite. Tente novamente.");
      }
    } finally {
      setPending(false);
    }
  }

  async function copyLink() {
    if (!created?.invite_url) {
      return;
    }
    try {
      await navigator.clipboard.writeText(created.invite_url);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="space-y-4">
      <form className="space-y-4" onSubmit={handleSubmit} noValidate>
        {error ? <Alert tone="error">{error}</Alert> : null}

        <div className="grid gap-4 sm:grid-cols-[1fr_180px]">
          <Field>
            <Label htmlFor="invite-email">E-mail do convidado</Label>
            <Input
              id="invite-email"
              name="email"
              type="email"
              autoComplete="off"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              aria-invalid={Boolean(fieldError)}
              aria-describedby={fieldError ? "invite-email-error" : "invite-email-hint"}
              placeholder="profissional@exemplo.com"
              required
            />
            {fieldError ? (
              <FieldError id="invite-email-error">{fieldError}</FieldError>
            ) : (
              <FieldHint id="invite-email-hint">
                A pessoa recebe o convite por e-mail ou o vê no app.
              </FieldHint>
            )}
          </Field>

          <Field>
            <Label htmlFor="invite-role">Papel</Label>
            <Select
              id="invite-role"
              name="role"
              value={role}
              onChange={(event) => setRole(event.target.value as Role)}
            >
              <option value="psychologist">Psicólogo</option>
              <option value="admin">Administrador</option>
            </Select>
          </Field>
        </div>

        <Button type="submit" disabled={pending}>
          {pending ? (
            <>
              <Loader2 aria-hidden="true" className="animate-spin" />
              Criando convite...
            </>
          ) : (
            "Criar convite"
          )}
        </Button>
      </form>

      {created ? (
        <Alert tone="success">
          <p className="font-medium">Convite registrado para {created.email}.</p>
          {created.existing_user ? (
            <p>
              Este e-mail já tem conta no Psique AI. O convite aparece automaticamente no painel da
              pessoa.
            </p>
          ) : created.invite_url ? (
            <div className="space-y-2">
              <p>Copie o link abaixo e envie para a pessoa convidada:</p>
              <div className="flex flex-col gap-2 sm:flex-row">
                <Input
                  aria-label="Link do convite"
                  readOnly
                  value={created.invite_url}
                  className="font-mono text-xs"
                  onFocus={(event) => event.currentTarget.select()}
                />
                <Button type="button" variant="outline" onClick={copyLink}>
                  {copied ? (
                    <>
                      <Check aria-hidden="true" />
                      Copiado
                    </>
                  ) : (
                    <>
                      <Copy aria-hidden="true" />
                      Copiar
                    </>
                  )}
                </Button>
              </div>
            </div>
          ) : (
            <p>
              O convite foi registrado, mas o envio de e-mail não está configurado neste ambiente. A
              pessoa verá o convite ao entrar no app.
            </p>
          )}
        </Alert>
      ) : null}
    </div>
  );
}
