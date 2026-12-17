import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { connection } from "next/server";

import { ApiError, apiRequest } from "@/lib/api/client";
import type { MeResponse, MembershipSummary } from "@/lib/api/types";
import { ACTIVE_ORGANIZATION_COOKIE } from "@/lib/auth/constants";
import { loginPath } from "@/lib/auth/routes";
import { createClient } from "@/lib/supabase/server";

export interface AppContext {
  me: MeResponse;
  accessToken: string;
  activeMembership: MembershipSummary | null;
  isAdmin: boolean;
}

export const getMe = cache(async (): Promise<{ me: MeResponse; accessToken: string }> => {
  // O cliente Supabase usa Date.now() ao carregar a sessão; sem isso o Next
  // tenta executar a leitura durante o prerender e bloqueia a rota.
  await connection();

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect(loginPath("/app"));
  }

  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session) {
    redirect(loginPath("/app"));
  }

  try {
    const me = await apiRequest<MeResponse>("/me", { token: session.access_token });
    return { me, accessToken: session.access_token };
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      await supabase.auth.signOut();
      redirect(loginPath("/app"));
    }
    throw error;
  }
});

export const getAppContext = cache(async (): Promise<AppContext> => {
  const { me, accessToken } = await getMe();

  if (me.needs_onboarding) {
    redirect("/onboarding");
  }

  const cookieStore = await cookies();
  const preferred = cookieStore.get(ACTIVE_ORGANIZATION_COOKIE)?.value;
  const activeMembership =
    me.memberships.find((membership) => membership.organization_id === preferred) ??
    me.memberships[0] ??
    null;

  return {
    me,
    accessToken,
    activeMembership,
    isAdmin: activeMembership?.role === "owner" || activeMembership?.role === "admin",
  };
});
