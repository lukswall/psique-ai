"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Trash2 } from "lucide-react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import { apiFromBrowser } from "@/lib/api/browser";
import { ApiError } from "@/lib/api/client";
import type { Member, Role } from "@/lib/api/types";

export function MemberActions({
  organizationId,
  member,
  currentUserId,
}: {
  organizationId: string;
  member: Member;
  currentUserId: string;
}) {
  const router = useRouter();
  const [role, setRole] = useState<Role>(member.role);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (member.role === "owner" || member.user_id === currentUserId) {
    return null;
  }

  async function handleRoleChange(nextRole: Role) {
    const previousRole = role;
    setRole(nextRole);
    setPending(true);
    setError(null);
    try {
      await apiFromBrowser<Member>(`/organizations/${organizationId}/members/${member.user_id}`, {
        method: "PATCH",
        body: { role: nextRole },
      });
      router.refresh();
    } catch (caught) {
      setRole(previousRole);
      setError(
        caught instanceof ApiError
          ? caught.message
          : "Não foi possível alterar o papel. Tente novamente.",
      );
    } finally {
      setPending(false);
    }
  }

  async function handleRemove() {
    const confirmed = window.confirm(`Remover ${member.full_name ?? member.email} da organização?`);
    if (!confirmed) {
      return;
    }

    setPending(true);
    setError(null);
    try {
      await apiFromBrowser<void>(`/organizations/${organizationId}/members/${member.user_id}`, {
        method: "DELETE",
      });
      router.refresh();
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : "Não foi possível remover o membro. Tente novamente.",
      );
      setPending(false);
    }
  }

  return (
    <div className="space-y-2">
      {error ? <Alert tone="error">{error}</Alert> : null}
      <div className="flex items-center gap-2">
        <Select
          aria-label={`Papel de ${member.full_name ?? member.email}`}
          value={role}
          onChange={(event) => handleRoleChange(event.target.value as Role)}
          disabled={pending}
          className="h-8 w-36"
        >
          <option value="psychologist">Psicólogo</option>
          <option value="admin">Administrador</option>
        </Select>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="text-destructive hover:text-destructive"
          onClick={handleRemove}
          disabled={pending}
        >
          {pending ? (
            <Loader2 aria-hidden="true" className="animate-spin" />
          ) : (
            <Trash2 aria-hidden="true" />
          )}
          Remover
        </Button>
      </div>
    </div>
  );
}
