"use client";

import { ApiError } from "@/lib/api/client";
import { getApiUrl } from "@/lib/env";
import { createClient } from "@/lib/supabase/client";

interface DownloadErrorBody {
  error?: {
    code?: string;
    message?: string;
  };
}

function filenameFromDisposition(disposition: string | null): string | null {
  if (!disposition) {
    return null;
  }
  const match = /filename="?([^";]+)"?/i.exec(disposition);
  return match?.[1] ?? null;
}

export async function downloadFromBrowser(path: string, fallbackFilename: string): Promise<string> {
  const supabase = createClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session) {
    throw new Error("Sessão expirada. Entre novamente.");
  }

  const response = await fetch(`${getApiUrl()}/api/v1${path}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${session.access_token}` },
    cache: "no-store",
  });

  if (!response.ok) {
    let body: DownloadErrorBody = {};
    try {
      body = (await response.json()) as DownloadErrorBody;
    } catch {
      // Resposta sem JSON: mantém a mensagem padrão.
    }
    throw new ApiError(
      response.status,
      body.error?.code ?? "download_failed",
      body.error?.message ?? "Não foi possível gerar o arquivo.",
    );
  }

  const blob = await response.blob();
  const filename =
    filenameFromDisposition(response.headers.get("Content-Disposition")) ?? fallbackFilename;
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = "noopener";
  anchor.click();
  URL.revokeObjectURL(url);
  return filename;
}
