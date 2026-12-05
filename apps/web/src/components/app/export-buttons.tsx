"use client";

import { useState } from "react";
import { Download, Loader2 } from "lucide-react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { ApiError } from "@/lib/api/client";
import { downloadFromBrowser } from "@/lib/api/download";

interface ExportButtonsProps {
  organizationId: string;
  documentId: string;
  documentType: string;
}

export function ExportButtons({ organizationId, documentId, documentType }: ExportButtonsProps) {
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState<"docx" | "pdf" | null>(null);

  async function download(format: "docx" | "pdf") {
    setError(null);
    setPending(format);
    try {
      await downloadFromBrowser(
        `/organizations/${organizationId}/documents/${documentId}/export?format=${format}`,
        `${documentType}-${documentId.slice(0, 8)}.${format}`,
      );
    } catch (caught) {
      if (caught instanceof ApiError) {
        setError(caught.message);
      } else if (caught instanceof Error) {
        setError(caught.message);
      } else {
        setError("Não foi possível gerar o arquivo. Tente novamente.");
      }
    } finally {
      setPending(null);
    }
  }

  return (
    <div className="space-y-3">
      {error ? <Alert tone="error">{error}</Alert> : null}
      <div className="flex flex-wrap gap-2">
        <Button type="button" onClick={() => download("docx")} disabled={pending !== null}>
          {pending === "docx" ? (
            <>
              <Loader2 aria-hidden="true" className="animate-spin" />
              Gerando DOCX...
            </>
          ) : (
            <>
              <Download aria-hidden="true" />
              Baixar DOCX
            </>
          )}
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => download("pdf")}
          disabled={pending !== null}
        >
          {pending === "pdf" ? (
            <>
              <Loader2 aria-hidden="true" className="animate-spin" />
              Gerando PDF...
            </>
          ) : (
            <>
              <Download aria-hidden="true" />
              Baixar PDF
            </>
          )}
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">
        Os arquivos são gerados sob demanda, com aviso de documento demonstrativo e sem assinatura.
      </p>
    </div>
  );
}
