"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { apiFromBrowser } from "@/lib/api/browser";
import { ApiError } from "@/lib/api/client";
import type { InviteAcceptResponse } from "@/lib/api/types";

export function AcceptInviteButton({
  inviteId,
  organizationName,
}: {
  inviteId: string;
  organizationName: string;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleAccept() {
    setPending(true);
    setError(null);
    try {
      await apiFromBrowser<InviteAcceptResponse>(`/invites/${inviteId}/accept`, {
        method: "POST",
      });
      router.refresh();
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : "Não foi possível aceitar o convite. Tente novamente.",
      );
      setPending(false);
    }
  }

  return (
    <div className="space-y-2">
      {error ? <Alert tone="error">{error}</Alert> : null}
      <Button type="button" size="sm" onClick={handleAccept} disabled={pending}>
        {pending ? (
          <>
            <Loader2 aria-hidden="true" className="animate-spin" />
            Aceitando...
          </>
        ) : (
          `Aceitar convite de ${organizationName}`
        )}
      </Button>
    </div>
  );
}
