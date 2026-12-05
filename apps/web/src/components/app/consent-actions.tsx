"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, ShieldCheck, ShieldOff } from "lucide-react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { apiFromBrowser } from "@/lib/api/browser";
import { ApiError } from "@/lib/api/client";
import type { Consent } from "@/lib/api/types";
import { formatDate } from "@/lib/format";

const CONSENT_VERSION = "2026-12-05";

interface ConsentActionsProps {
  organizationId: string;
  patientId: string;
  consent: Consent | null;
}

export function ConsentActions({ organizationId, patientId, consent }: ConsentActionsProps) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function grant() {
    setError(null);
    setPending(true);
    try {
      await apiFromBrowser<Consent>(
        `/organizations/${organizationId}/patients/${patientId}/consents`,
        { method: "POST", body: { version: CONSENT_VERSION } },
      );
      router.refresh();
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : "Não foi possível registrar o consentimento. Tente novamente.",
      );
    } finally {
      setPending(false);
    }
  }

  async function revoke() {
    if (!consent) {
      return;
    }
    if (
      !window.confirm(
        "Revogar o consentimento impede criar e exportar novos documentos deste paciente. Deseja continuar?",
      )
    ) {
      return;
    }
    setError(null);
    setPending(true);
    try {
      await apiFromBrowser<Consent>(
        `/organizations/${organizationId}/patients/${patientId}/consents/${consent.id}/revoke`,
        { method: "POST" },
      );
      router.refresh();
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : "Não foi possível revogar o consentimento. Tente novamente.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-3">
      {error ? <Alert tone="error">{error}</Alert> : null}

      {consent ? (
        <>
          <div className="flex items-start gap-2 text-sm">
            <ShieldCheck aria-hidden="true" className="mt-0.5 size-4 text-emerald-700" />
            <div>
              <p className="font-medium">Consentimento ativo para geração de documentos</p>
              <p className="text-muted-foreground">
                Versão {consent.version}, registrada em {formatDate(consent.granted_at)}.
              </p>
            </div>
          </div>
          <Button type="button" variant="outline" onClick={revoke} disabled={pending}>
            {pending ? (
              <>
                <Loader2 aria-hidden="true" className="animate-spin" />
                Revogando...
              </>
            ) : (
              "Revogar consentimento"
            )}
          </Button>
        </>
      ) : (
        <>
          <div className="flex items-start gap-2 text-sm">
            <ShieldOff aria-hidden="true" className="mt-0.5 size-4 text-amber-700" />
            <div>
              <p className="font-medium">Sem consentimento ativo</p>
              <p className="text-muted-foreground">
                Registre o consentimento para geração de documentos antes de criar um laudo.
              </p>
            </div>
          </div>
          <Button type="button" onClick={grant} disabled={pending}>
            {pending ? (
              <>
                <Loader2 aria-hidden="true" className="animate-spin" />
                Registrando...
              </>
            ) : (
              "Registrar consentimento"
            )}
          </Button>
        </>
      )}
    </div>
  );
}
