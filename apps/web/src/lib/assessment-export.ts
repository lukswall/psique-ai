import type {
  AssessmentDetail,
  RavltAssessmentContent,
  RavltIndicatorResult,
} from "@/lib/api/types";
import { assessmentFormLabel, RAVLT_STATUS_LABELS } from "@/lib/assessments";
import { formatIsoDate } from "@/lib/format";

const SVG_NAMESPACE = "http://www.w3.org/2000/svg";

function csvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) {
    return "";
  }
  const text = String(value);
  return /[";\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function csvRow(cells: Array<string | number | null | undefined>): string {
  return cells.map(csvCell).join(";");
}

export function exportNumber(value: number | null | undefined): string {
  if (value === null || value === undefined) {
    return "";
  }
  if (Number.isInteger(value)) {
    return String(value);
  }
  return value.toFixed(4).replace(/0+$/, "").replace(/\.$/, "").replace(".", ",");
}

export function slugifyFilenamePart(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

export function ravltExportBaseName(
  assessment: Pick<AssessmentDetail, "patient_name" | "application_date">,
): string {
  const patient = slugifyFilenamePart(assessment.patient_name) || "paciente";
  return `ravlt-${patient}-${assessment.application_date.slice(0, 10)}`;
}

export function buildRavltCsv(assessment: AssessmentDetail): string {
  const content = assessment.content;
  if (content.instrument_code !== "ravlt") {
    throw new Error("A exportação de dados desta tela está disponível apenas para o RAVLT.");
  }
  const ravlt = content as RavltAssessmentContent;
  const scores = new Map<string, number | null>(
    ravlt.indicators.map((indicator: RavltIndicatorResult): [string, number | null] => [
      indicator.code,
      indicator.score,
    ]),
  );

  const rows: string[] = [];
  rows.push(csvRow(["RAVLT — Correção de teste"]));
  rows.push(csvRow(["Metadado", "Valor"]));
  rows.push(csvRow(["Instrumento", assessment.instrument_name]));
  rows.push(csvRow(["Formulário", assessmentFormLabel(ravlt.form)]));
  rows.push(csvRow(["Versão/adaptação", assessment.instrument_version]));
  rows.push(csvRow(["Paciente", assessment.patient_name]));
  rows.push(csvRow(["Data da aplicação", formatIsoDate(assessment.application_date)]));
  rows.push(csvRow(["Idade na aplicação", assessment.age_at_application]));
  rows.push(csvRow(["Faixa normativa", `${ravlt.age_band_label} (${ravlt.age_band_code})`]));
  rows.push(csvRow(["Versão normativa", ravlt.norm_version]));
  rows.push(csvRow(["Fonte normativa", ravlt.norm_source]));
  rows.push(csvRow(["Checksum das normas", ravlt.norms_checksum]));
  rows.push(csvRow(["Hash do conteúdo", assessment.content_hash]));
  rows.push("");

  rows.push(csvRow(["Entradas"]));
  rows.push(csvRow(["Indicador", "Escore informado"]));
  const inputs: Array<[string, number | null]> = [
    ["A1", ravlt.scores.a1],
    ["A2", ravlt.scores.a2],
    ["A3", ravlt.scores.a3],
    ["A4", ravlt.scores.a4],
    ["A5", ravlt.scores.a5],
    ["B1", ravlt.scores.b1],
    ["A6", ravlt.scores.a6],
    ["A7", ravlt.scores.a7],
    ["R", ravlt.scores.r],
  ];
  for (const [label, value] of inputs) {
    rows.push(csvRow([label, value]));
  }
  rows.push(
    csvRow([
      "Acertos de reconhecimento (referência)",
      ravlt.scores.recognition_hits ?? "Não informado",
    ]),
  );
  rows.push("");

  rows.push(csvRow(["Indicadores"]));
  rows.push(
    csvRow([
      "Indicador",
      "Nome completo",
      "Escore bruto",
      "Percentil",
      "Classificação",
      "Função cognitiva",
      "Situação",
      "Observação",
    ]),
  );
  for (const indicator of ravlt.indicators) {
    rows.push(
      csvRow([
        indicator.label,
        indicator.full_name ?? "",
        exportNumber(indicator.score),
        indicator.percentile ?? "",
        indicator.classification ?? "",
        indicator.cognitive_function ?? "",
        RAVLT_STATUS_LABELS[indicator.status],
        indicator.note ?? "",
      ]),
    );
  }
  rows.push("");

  rows.push(csvRow(["Curva e referências da faixa etária"]));
  rows.push(csvRow(["Indicador", "Obtido", "Esperado (P50)", "Mínimo (P25)"]));
  for (const point of ravlt.chart.points) {
    rows.push(
      csvRow([
        point.label,
        exportNumber(scores.get(point.code) ?? null),
        exportNumber(point.expected),
        exportNumber(point.minimum),
      ]),
    );
  }
  rows.push(csvRow(["Nota do gráfico", ravlt.chart.note]));
  if (ravlt.warnings.length > 0) {
    rows.push("");
    rows.push(csvRow(["Avisos"]));
    for (const warning of ravlt.warnings) {
      rows.push(csvRow([warning]));
    }
  }
  rows.push("");
  rows.push(csvRow(["Interpretação do profissional"]));
  rows.push(csvRow([ravlt.interpretation || "Não informada."]));
  return `${rows.join("\r\n")}\r\n`;
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = "noopener";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function loadSvgImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error("Não foi possível gerar a imagem do gráfico."));
    image.src = url;
  });
}

function svgDimensions(svg: SVGSVGElement): { width: number; height: number } {
  const viewBox = svg
    .getAttribute("viewBox")
    ?.trim()
    .split(/[\s,]+/)
    .map((part) => Number(part));
  if (viewBox && viewBox.length === 4 && viewBox[2] > 0 && viewBox[3] > 0) {
    return { width: viewBox[2], height: viewBox[3] };
  }
  const width = Number(svg.getAttribute("width"));
  const height = Number(svg.getAttribute("height"));
  return {
    width: Number.isFinite(width) && width > 0 ? width : 720,
    height: Number.isFinite(height) && height > 0 ? height : 410,
  };
}

export async function renderSvgToPngBlob(svg: SVGSVGElement, scale = 2): Promise<Blob> {
  const clone = svg.cloneNode(true) as SVGSVGElement;
  clone.setAttribute("xmlns", SVG_NAMESPACE);
  const { width, height } = svgDimensions(svg);
  clone.setAttribute("width", String(width));
  clone.setAttribute("height", String(height));

  const serialized = new XMLSerializer().serializeToString(clone);
  const svgUrl = URL.createObjectURL(
    new Blob([serialized], { type: "image/svg+xml;charset=utf-8" }),
  );
  try {
    const image = await loadSvgImage(svgUrl);
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const context = canvas.getContext("2d");
    if (!context) {
      throw new Error("Não foi possível gerar a imagem do gráfico.");
    }
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error("Não foi possível gerar a imagem do gráfico."));
        }
      }, "image/png");
    });
  } finally {
    URL.revokeObjectURL(svgUrl);
  }
}
