"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { apiFromBrowser } from "@/lib/api/browser";
import { ApiError } from "@/lib/api/client";
import type { ClinicalCase } from "@/lib/api/types";

interface CaseStatusActionsProps {
  organizationId: string;
  caseId: string;
  status: string;
}

export function CaseStatusActions({ organizationId, caseId, status }: CaseStatusActionsProps) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const isOpen = status === "open";

  async function toggle() {
    if (
      isOpen &&
      !window.confirm(
        "Fechar o caso impede criar ou exportar novos documentos até que ele seja reaberto. Deseja continuar?",
      )
    ) {
      return;
    }
    setError(null);
    setPending(true);
    try {
      await apiFromBrowser<ClinicalCase>(
        `/organizations/${organizationId}/cases/${caseId}/${isOpen ? "close" : "reopen"}`,
        { method: "POST" },
      );
      router.refresh();
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : "Não foi possível alterar o caso. Tente novamente.",
      );
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-3">
      {error ? <Alert tone="error">{error}</Alert> : null}
      <Button type="button" variant="outline" onClick={toggle} disabled={pending}>
        {pending ? (
          <>
            <Loader2 aria-hidden="true" className="animate-spin" />
            Atualizando...
          </>
        ) : isOpen ? (
          "Fechar caso"
        ) : (
          "Reabrir caso"
        )}
      </Button>
    </div>
  );
}
