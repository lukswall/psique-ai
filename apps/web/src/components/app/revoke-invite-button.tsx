"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, X } from "lucide-react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { apiFromBrowser } from "@/lib/api/browser";
import { ApiError } from "@/lib/api/client";

export function RevokeInviteButton({
  organizationId,
  inviteId,
  email,
}: {
  organizationId: string;
  inviteId: string;
  email: string;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleRevoke() {
    const confirmed = window.confirm(`Revogar o convite de ${email}?`);
    if (!confirmed) {
      return;
    }

    setPending(true);
    setError(null);
    try {
      await apiFromBrowser<void>(`/organizations/${organizationId}/invites/${inviteId}`, {
        method: "DELETE",
      });
      router.refresh();
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : "Não foi possível revogar o convite. Tente novamente.",
      );
      setPending(false);
    }
  }

  return (
    <div className="space-y-1">
      {error ? <Alert tone="error">{error}</Alert> : null}
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="text-destructive hover:text-destructive"
        onClick={handleRevoke}
        disabled={pending}
      >
        {pending ? (
          <Loader2 aria-hidden="true" className="animate-spin" />
        ) : (
          <X aria-hidden="true" />
        )}
        Revogar
      </Button>
    </div>
  );
}
