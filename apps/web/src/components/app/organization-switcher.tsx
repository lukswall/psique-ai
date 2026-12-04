"use client";

import { useRouter } from "next/navigation";

import { Select } from "@/components/ui/select";
import { ACTIVE_ORGANIZATION_COOKIE } from "@/lib/auth/constants";
import type { MembershipSummary } from "@/lib/api/types";

export function OrganizationSwitcher({
  memberships,
  activeId,
}: {
  memberships: MembershipSummary[];
  activeId: string;
}) {
  const router = useRouter();

  if (memberships.length <= 1) {
    return null;
  }

  function handleChange(organizationId: string) {
    const secure = window.location.protocol === "https:" ? "; secure" : "";
    document.cookie = `${ACTIVE_ORGANIZATION_COOKIE}=${organizationId}; path=/; max-age=31536000; samesite=lax${secure}`;
    router.refresh();
  }

  return (
    <div className="space-y-1">
      <label htmlFor="organization-switcher" className="text-xs font-medium text-muted-foreground">
        Organização ativa
      </label>
      <Select
        id="organization-switcher"
        value={activeId}
        onChange={(event) => handleChange(event.target.value)}
      >
        {memberships.map((membership) => (
          <option key={membership.organization_id} value={membership.organization_id}>
            {membership.organization_name}
          </option>
        ))}
      </Select>
    </div>
  );
}
