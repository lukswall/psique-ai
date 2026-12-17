"use client";

import { useState } from "react";
import { FileSpreadsheet, ImageDown, Loader2 } from "lucide-react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import type { AssessmentDetail } from "@/lib/api/types";
import {
  buildRavltCsv,
  ravltExportBaseName,
  renderSvgToPngBlob,
  triggerBlobDownload,
} from "@/lib/assessment-export";

const FALLBACK_ERROR = "Não foi possível gerar o arquivo. Tente novamente.";

function errorMessage(caught: unknown): string {
  return caught instanceof Error ? caught.message : FALLBACK_ERROR;
}

export function RavltExportButtons({ assessment }: { assessment: AssessmentDetail }) {
  const [pending, setPending] = useState<"png" | "csv" | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function exportChart() {
    setError(null);
    setPending("png");
    try {
      const svg = document.getElementById("ravlt-chart");
      if (!(svg instanceof SVGSVGElement)) {
        throw new Error("Gráfico não encontrado na página.");
      }
      const blob = await renderSvgToPngBlob(svg, 2);
      triggerBlobDownload(blob, `${ravltExportBaseName(assessment)}.png`);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setPending(null);
    }
  }

  function exportCsv() {
    setError(null);
    setPending("csv");
    try {
      const blob = new Blob(["\uFEFF", buildRavltCsv(assessment)], {
        type: "text/csv;charset=utf-8",
      });
      triggerBlobDownload(blob, `${ravltExportBaseName(assessment)}.csv`);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setPending(null);
    }
  }

  return (
    <div className="space-y-2">
      {error ? <Alert tone="error">{error}</Alert> : null}
      <div className="flex flex-wrap gap-2 print:hidden">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={exportChart}
          disabled={pending !== null}
          aria-busy={pending === "png"}
        >
          {pending === "png" ? (
            <>
              <Loader2 aria-hidden="true" className="animate-spin" />
              Gerando imagem...
            </>
          ) : (
            <>
              <ImageDown aria-hidden="true" />
              Baixar gráfico (PNG)
            </>
          )}
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={exportCsv}
          disabled={pending !== null}
          aria-busy={pending === "csv"}
        >
          {pending === "csv" ? (
            <>
              <Loader2 aria-hidden="true" className="animate-spin" />
              Gerando CSV...
            </>
          ) : (
            <>
              <FileSpreadsheet aria-hidden="true" />
              Baixar dados (CSV)
            </>
          )}
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">
        Arquivos gerados localmente no navegador, sem envio a terceiros. O CSV inclui identificação,
        entradas, indicadores com função cognitiva, curva por faixa etária, avisos e interpretação.
      </p>
    </div>
  );
}
