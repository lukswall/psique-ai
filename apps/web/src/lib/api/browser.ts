"use client";

import { apiRequest } from "@/lib/api/client";
import { createClient } from "@/lib/supabase/client";

export async function apiFromBrowser<T>(
  path: string,
  options: Omit<Parameters<typeof apiRequest<T>>[1], "token"> = {},
): Promise<T> {
  const supabase = createClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session) {
    throw new Error("Sessão expirada. Entre novamente.");
  }

  return apiRequest<T>(path, { ...options, token: session.access_token });
}
