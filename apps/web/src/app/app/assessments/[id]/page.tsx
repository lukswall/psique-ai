import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ClipboardCheck, FilePlus2 } from "lucide-react";

import { RavltExportButtons } from "@/components/app/ravlt-export-buttons";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ApiError, apiRequest } from "@/lib/api/client";
import type {
  AssessmentDetail,
  AssessmentStandardScore,
  RavltAssessmentContent,
  Rias2AssessmentContent,
  VinelandAssessmentContent,
} from "@/lib/api/types";
import {
  ASSESSMENT_NEW_PATHS,
  RAVLT_CHART_GROUPS,
  RAVLT_STATUS_LABELS,
  RIAS2_INDICES,
  assessmentFormLabel,
  domainLabel,
  rias2SubtestLabel,
  subdomainLabel,
} from "@/lib/assessments";
import { getAppContext } from "@/lib/auth/context";
import { formatDate, formatIsoDate } from "@/lib/format";

// Página autenticada: depende de sessão e API por requisição.
export const instant = false;

export const metadata: Metadata = {
  title: "Correção de teste",
};

function scoreSummary(score: AssessmentStandardScore): string {
  const parts = [`Padrão ${score.standard_score}`];
  if (score.percentile !== null) {
    parts.push(`percentil ${score.percentile}`);
  }
  if (score.ci_lower !== null && score.ci_upper !== null) {
    const level = score.ci_level !== null ? ` ${score.ci_level}%` : "";
    parts.push(`IC${level}: ${score.ci_lower}–${score.ci_upper}`);
  }
  return parts.join(" · ");
}

function VinelandResult({ content }: { content: VinelandAssessmentContent }) {
  const motorDomains = content.domains.filter((domain) => domain.code === "motor");

  return (
    <>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>ABC</CardTitle>
            <CardDescription>
              Composto de adaptação comportamental dos três domínios principais.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-1 text-sm">
            <p className="text-2xl font-semibold">{content.abc.standard_score}</p>
            <p className="text-muted-foreground">
              {content.abc.percentile !== null ? `Percentil ${content.abc.percentile} · ` : ""}
              {content.abc.ci_lower !== null && content.abc.ci_upper !== null
                ? `IC${content.abc.ci_level !== null ? ` ${content.abc.ci_level}%` : ""}: ${content.abc.ci_lower}–${content.abc.ci_upper}`
                : "Sem intervalo de confiança informado"}
            </p>
            <p className="pt-2 text-xs text-muted-foreground">
              A pontuação motora não participa do ABC.
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Escores por subdomínio</CardTitle>
          <CardDescription>
            Escore bruto, escala v, idade equivalente e GSV conforme conferência no manual.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {content.subdomains.length === 0 ? (
            <p className="rounded-md border border-dashed px-4 py-3 text-sm text-muted-foreground">
              Formulário de domínios: esta correção não possui escores por subdomínio.
            </p>
          ) : (
            <div className="overflow-x-auto rounded-md border">
              <table className="w-full text-left text-sm">
                <caption className="sr-only">Escores por subdomínio do Vineland-3</caption>
                <thead className="bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th scope="col" className="px-3 py-2 font-medium">
                      Subdomínio
                    </th>
                    <th scope="col" className="px-3 py-2 font-medium">
                      Bruto
                    </th>
                    <th scope="col" className="px-3 py-2 font-medium">
                      Escala v
                    </th>
                    <th scope="col" className="px-3 py-2 font-medium">
                      Idade equiv.
                    </th>
                    <th scope="col" className="px-3 py-2 font-medium">
                      GSV
                    </th>
                    <th scope="col" className="px-3 py-2 font-medium">
                      Base/teto
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {content.subdomains.map((subdomain) => (
                    <tr key={subdomain.code} className="border-t">
                      <th scope="row" className="px-3 py-2 font-normal">
                        {subdomainLabel(subdomain.code)}
                      </th>
                      <td className="px-3 py-2">{subdomain.raw_score}</td>
                      <td className="px-3 py-2">{subdomain.v_scale}</td>
                      <td className="px-3 py-2">{subdomain.age_equivalent ?? "—"}</td>
                      <td className="px-3 py-2">{subdomain.gsv ?? "—"}</td>
                      <td className="px-3 py-2 text-xs text-muted-foreground">
                        {subdomain.scoring_trace
                          ? `Base ${subdomain.scoring_trace.basal_start}–${subdomain.scoring_trace.basal_end} · Teto ${subdomain.scoring_trace.ceiling_start}–${subdomain.scoring_trace.ceiling_end}`
                          : "Manual"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Domínios</CardTitle>
            <CardDescription>Escores padrão e intervalos informados.</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2 text-sm">
              {content.domains.map((domain) => (
                <li
                  key={domain.code}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-md border px-3 py-2"
                >
                  <span className="font-medium">{domainLabel(domain.code)}</span>
                  <span className="text-muted-foreground">{scoreSummary(domain)}</span>
                </li>
              ))}
            </ul>
            {motorDomains.length > 0 ? (
              <p className="mt-3 text-xs text-muted-foreground">
                Habilidades motoras são registradas separadamente e ficam fora do ABC.
              </p>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Comportamentos mal-adaptativos</CardTitle>
            <CardDescription>Escalas v e itens críticos individuais.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <p>
              <span className="text-muted-foreground">Internalizantes: </span>
              {content.maladaptive.internalizing_v ?? "não informado"}
            </p>
            <p>
              <span className="text-muted-foreground">Externalizantes: </span>
              {content.maladaptive.externalizing_v ?? "não informado"}
            </p>
            <p className="whitespace-pre-wrap">
              <span className="text-muted-foreground">Itens críticos: </span>
              {content.maladaptive.critical_items || "não informados"}
            </p>
            <p className="text-xs text-muted-foreground">
              Itens críticos não são somados e não entram no ABC.
            </p>
          </CardContent>
        </Card>
      </div>
    </>
  );
}

function Rias2Result({ content }: { content: Rias2AssessmentContent }) {
  const cix = content.indexes.find((index) => index.code === "cix");

  return (
    <>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>CIX</CardTitle>
            <CardDescription>
              Índice de Inteligência Composto dos quatro subtestes de raciocínio.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-1 text-sm">
            <p className="text-2xl font-semibold">{cix?.standard_score ?? "—"}</p>
            <p className="text-muted-foreground">
              {cix ? scoreSummary(cix) : "Sem índice composto informado nesta correção"}
            </p>
            <p className="pt-2 text-xs text-muted-foreground">
              Escores transcritos das tabelas normativas oficiais e conferidos pelo profissional.
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Escores por subteste</CardTitle>
          <CardDescription>Escore bruto e escore T conforme conferência no manual.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto rounded-md border">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">Escores por subteste do RIAS-2</caption>
              <thead className="bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th scope="col" className="px-3 py-2 font-medium">
                    Subteste
                  </th>
                  <th scope="col" className="px-3 py-2 font-medium">
                    Bruto
                  </th>
                  <th scope="col" className="px-3 py-2 font-medium">
                    Escore T
                  </th>
                </tr>
              </thead>
              <tbody>
                {content.subtests.map((subtest) => (
                  <tr key={subtest.code} className="border-t">
                    <th scope="row" className="px-3 py-2 font-normal">
                      {rias2SubtestLabel(subtest.code)}
                    </th>
                    <td className="px-3 py-2">{subtest.raw_score}</td>
                    <td className="px-3 py-2">{subtest.t_score}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Índices</CardTitle>
          <CardDescription>
            Escores padronizados, percentis e intervalos de confiança informados.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ul className="space-y-2 text-sm">
            {content.indexes.map((index) => {
              const definition = RIAS2_INDICES.find((item) => item.code === index.code);
              return (
                <li
                  key={index.code}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-md border px-3 py-2"
                >
                  <span className="font-medium">
                    {definition
                      ? `${definition.shortLabel} — ${definition.label.split(" — ")[1]}`
                      : index.code}
                  </span>
                  <span className="text-muted-foreground">{scoreSummary(index)}</span>
                </li>
              );
            })}
          </ul>
          {!content.indexes.some((index) => index.code === "cmx") ? (
            <p className="mt-3 text-xs text-muted-foreground">
              Os subtestes de memória e o índice CMX não foram incluídos nesta correção.
            </p>
          ) : null}
          {!content.indexes.some((index) => index.code === "spi") ? (
            <p className="mt-1 text-xs text-muted-foreground">
              Os subtestes de processamento rápido e o índice SPI não foram incluídos nesta
              correção.
            </p>
          ) : null}
        </CardContent>
      </Card>
    </>
  );
}

const CHART_FONT = "Arial, Helvetica, sans-serif";
const CHART_COLORS = {
  obtained: "#111827",
  expected: "#0284c7",
  minimum: "#6b7280",
  grid: "#e5e7eb",
  axis: "#4b5563",
  text: "#111827",
  muted: "#6b7280",
  background: "#ffffff",
} as const;

function ravltScoreLabel(value: number | null): string {
  if (value === null) {
    return "—";
  }
  return Number.isInteger(value) ? String(value) : value.toFixed(2).replace(".", ",");
}

function wrapSvgText(text: string, maxChars: number): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length > maxChars && current) {
      lines.push(current);
      current = word;
    } else {
      current = candidate;
    }
  }
  if (current) {
    lines.push(current);
  }
  return lines;
}

function RavltChart({
  assessment,
  content,
}: {
  assessment: AssessmentDetail;
  content: RavltAssessmentContent;
}) {
  const learningCodes = RAVLT_CHART_GROUPS[0].codes;
  const points = content.chart.points.filter((point) => learningCodes.includes(point.code));
  const indicators = new Map(content.indicators.map((indicator) => [indicator.code, indicator]));

  const width = 760;
  const height = 500;
  const padding = { top: 124, right: 28, bottom: 88, left: 48 };
  const plotWidth = width - padding.left - padding.right;
  const plotHeight = height - padding.top - padding.bottom;
  const maxScore = 15;

  function x(index: number): number {
    return points.length <= 1
      ? padding.left + plotWidth / 2
      : padding.left + (index / (points.length - 1)) * plotWidth;
  }

  function y(value: number): number {
    const bounded = Math.max(0, Math.min(maxScore, value));
    return padding.top + plotHeight - (bounded / maxScore) * plotHeight;
  }

  const series = [
    {
      key: "obtained",
      color: CHART_COLORS.obtained,
      width: 2.5,
      dash: undefined,
      values: points.map((point) => indicators.get(point.code)?.score ?? null),
    },
    {
      key: "expected",
      color: CHART_COLORS.expected,
      width: 2,
      dash: "6 4",
      values: points.map((point) => point.expected),
    },
    {
      key: "minimum",
      color: CHART_COLORS.minimum,
      width: 2,
      dash: "2 4",
      values: points.map((point) => point.minimum),
    },
  ];

  const legend = [
    { key: "obtained", label: "Obtido", x: padding.left, color: CHART_COLORS.obtained },
    {
      key: "expected",
      label: "Esperado (P50)",
      x: padding.left + 104,
      color: CHART_COLORS.expected,
    },
    {
      key: "minimum",
      label: "Mínimo (P25)",
      x: padding.left + 252,
      color: CHART_COLORS.minimum,
    },
  ];

  const noteLines = wrapSvgText(content.chart.note, 112).slice(0, 2);

  return (
    <figure className="space-y-3">
      <figcaption className="space-y-1">
        <p className="text-sm font-medium">Curva de aprendizagem e evocação</p>
        <p className="text-xs text-muted-foreground">
          Comparação dos escores obtidos com as séries Esperado (P50) e Mínimo (P25) da planilha,
          para a faixa etária {content.age_band_label}. A curva exibe A1–R; a tabela abaixo inclui
          também ALT, VE, IP e IR.
        </p>
      </figcaption>

      <div className="overflow-x-auto rounded-md border bg-white p-2">
        <svg
          id="ravlt-chart"
          xmlns="http://www.w3.org/2000/svg"
          viewBox={`0 0 ${width} ${height}`}
          width={width}
          height={height}
          className="h-auto w-full min-w-[640px]"
          role="img"
          aria-labelledby="ravlt-chart-title ravlt-chart-desc"
          fontFamily={CHART_FONT}
        >
          <title id="ravlt-chart-title">Curva de aprendizagem e evocação do RAVLT</title>
          <desc id="ravlt-chart-desc">
            Gráfico de linhas com os escores obtidos e as séries de referência Esperado e Mínimo
            para os indicadores A1, A2, A3, A4, A5, B1, A6, A7 e R, da faixa etária{" "}
            {content.age_band_label}. Os mesmos valores estão na tabela abaixo.
          </desc>
          <rect width={width} height={height} fill={CHART_COLORS.background} />

          <text x={padding.left} y={30} fontSize={16} fontWeight={700} fill={CHART_COLORS.text}>
            Curva de aprendizagem e evocação — RAVLT
          </text>
          <text x={padding.left} y={52} fontSize={11} fill={CHART_COLORS.axis}>
            Paciente: {assessment.patient_name}
          </text>
          <text x={padding.left} y={68} fontSize={11} fill={CHART_COLORS.axis}>
            Aplicação: {formatIsoDate(assessment.application_date)} · Faixa etária:{" "}
            {content.age_band_label} ({content.age_band_code})
          </text>

          <g fontSize={11} fill={CHART_COLORS.axis}>
            {legend.map((item) => (
              <g key={item.key}>
                <line
                  x1={item.x}
                  x2={item.x + 26}
                  y1={96}
                  y2={96}
                  stroke={item.color}
                  strokeWidth={2}
                  strokeDasharray={
                    item.key === "expected" ? "6 4" : item.key === "minimum" ? "2 4" : undefined
                  }
                />
                <text x={item.x + 34} y={100}>
                  {item.label}
                </text>
              </g>
            ))}
          </g>

          <g>
            {[0, 5, 10, 15].map((tick) => (
              <g key={tick}>
                <line
                  x1={padding.left}
                  x2={width - padding.right}
                  y1={y(tick)}
                  y2={y(tick)}
                  stroke={CHART_COLORS.grid}
                  strokeDasharray="2 4"
                />
                <text
                  x={padding.left - 8}
                  y={y(tick) + 4}
                  textAnchor="end"
                  fill={CHART_COLORS.axis}
                  fontSize={10}
                >
                  {tick}
                </text>
              </g>
            ))}
          </g>

          {series.map((item) => (
            <g key={item.key}>
              <polyline
                fill="none"
                stroke={item.color}
                strokeWidth={item.width}
                strokeDasharray={item.dash}
                strokeLinejoin="round"
                strokeLinecap="round"
                points={item.values
                  .map((value, index) => (value === null ? null : `${x(index)},${y(value)}`))
                  .filter((value): value is string => value !== null)
                  .join(" ")}
              />
              {item.values.map((value, index) =>
                value === null ? null : (
                  <circle
                    key={`${item.key}-${points[index]?.code ?? index}`}
                    cx={x(index)}
                    cy={y(value)}
                    r={item.key === "obtained" ? 4 : 2.5}
                    fill={item.color}
                  />
                ),
              )}
              {item.key === "obtained"
                ? item.values.map((value, index) =>
                    value === null ? null : (
                      <text
                        key={`obtained-label-${points[index]?.code ?? index}`}
                        x={x(index)}
                        y={y(value) - 9}
                        textAnchor="middle"
                        fontSize={10}
                        fontWeight={600}
                        fill={CHART_COLORS.text}
                      >
                        {ravltScoreLabel(value)}
                      </text>
                    ),
                  )
                : null}
            </g>
          ))}

          <g>
            {points.map((point, index) => (
              <text
                key={point.code}
                x={x(index)}
                y={height - padding.bottom + 22}
                textAnchor="middle"
                fill={CHART_COLORS.axis}
                fontSize={11}
              >
                {point.label}
              </text>
            ))}
          </g>

          <g fontSize={10} fill={CHART_COLORS.muted}>
            {noteLines.map((line, index) => (
              <text key={line} x={padding.left} y={height - 42 + index * 14}>
                {line}
              </text>
            ))}
            <text x={padding.left} y={height - 42 + noteLines.length * 14}>
              As séries de referência não substituem avaliação clínica.
            </text>
          </g>
        </svg>
      </div>

      <div className="overflow-x-auto rounded-md border">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">
            Valores obtidos e referências da curva de aprendizagem e dos índices derivados do RAVLT
          </caption>
          <thead className="bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
            <tr>
              <th scope="col" className="px-3 py-2 font-medium">
                Indicador
              </th>
              <th scope="col" className="px-3 py-2 font-medium">
                Obtido
              </th>
              <th scope="col" className="px-3 py-2 font-medium">
                Esperado (P50)
              </th>
              <th scope="col" className="px-3 py-2 font-medium">
                Mínimo (P25)
              </th>
            </tr>
          </thead>
          <tbody>
            {content.chart.points.map((point) => (
              <tr key={point.code} className="border-t">
                <th scope="row" className="px-3 py-2 font-normal">
                  {point.label}
                </th>
                <td className="px-3 py-2">
                  {ravltScoreLabel(indicators.get(point.code)?.score ?? null)}
                </td>
                <td className="px-3 py-2">{ravltScoreLabel(point.expected)}</td>
                <td className="px-3 py-2">{ravltScoreLabel(point.minimum)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-muted-foreground">{content.chart.note}</p>
    </figure>
  );
}

function RavltResult({
  assessment,
  content,
}: {
  assessment: AssessmentDetail;
  content: RavltAssessmentContent;
}) {
  const total = content.indicators.find((indicator) => indicator.code === "total");

  return (
    <>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Total (A1–A5)</CardTitle>
            <CardDescription>Somatório das cinco tentativas da lista A.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-1 text-sm">
            <p className="text-2xl font-semibold">{ravltScoreLabel(total?.score ?? null)}</p>
            <p className="text-muted-foreground">
              {total?.percentile
                ? `Percentil ${total.percentile} · ${total.classification ?? "Classificação pendente"}`
                : (total?.note ?? "Sem percentil disponível")}
            </p>
            <p className="pt-2 text-xs text-muted-foreground">
              Faixa normativa: {content.age_band_label} · Versão {content.norm_version}.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Reconhecimento</CardTitle>
            <CardDescription>
              Escore R (reconhecimento após 20 min) e acertos de reconhecimento informados.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-1 text-sm">
            <p>
              <span className="text-muted-foreground">R — reconhecimento após 20 min: </span>
              {content.scores.r}
            </p>
            <p>
              <span className="text-muted-foreground">Acertos de reconhecimento: </span>
              {content.scores.recognition_hits ?? "não informados"}
            </p>
            <p className="pt-2 text-xs text-muted-foreground">
              Os acertos ficam apenas como referência e não são usados para calcular R.
            </p>
          </CardContent>
        </Card>
      </div>

      {content.warnings.length > 0 ? (
        <Alert tone="info">
          <ul className="list-disc space-y-1 pl-4">
            {content.warnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        </Alert>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Indicadores do RAVLT</CardTitle>
          <CardDescription>
            Escore bruto, percentil, classificação, função cognitiva (planilha) e motivo de
            indisponibilidade conforme a tabela normativa versionada.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto rounded-md border">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">
                Indicadores do RAVLT com escore, percentil, classificação, função cognitiva e
                situação
              </caption>
              <thead className="bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th scope="col" className="px-3 py-2 font-medium">
                    Indicador
                  </th>
                  <th scope="col" className="px-3 py-2 font-medium">
                    Escore
                  </th>
                  <th scope="col" className="px-3 py-2 font-medium">
                    Percentil
                  </th>
                  <th scope="col" className="px-3 py-2 font-medium">
                    Classificação
                  </th>
                  <th scope="col" className="px-3 py-2 font-medium">
                    Função cognitiva
                  </th>
                  <th scope="col" className="px-3 py-2 font-medium">
                    Situação
                  </th>
                  <th scope="col" className="px-3 py-2 font-medium">
                    Observação
                  </th>
                </tr>
              </thead>
              <tbody>
                {content.indicators.map((indicator) => (
                  <tr
                    key={indicator.code}
                    className={indicator.code === "total" ? "border-t bg-muted/30" : "border-t"}
                  >
                    <th scope="row" className="px-3 py-2 font-normal">
                      <span className="font-medium">{indicator.label}</span>
                      {indicator.full_name ? (
                        <span className="block text-xs text-muted-foreground">
                          {indicator.full_name}
                        </span>
                      ) : null}
                    </th>
                    <td className="px-3 py-2">{ravltScoreLabel(indicator.score)}</td>
                    <td className="px-3 py-2">{indicator.percentile ?? "—"}</td>
                    <td className="px-3 py-2">{indicator.classification ?? "—"}</td>
                    <td className="px-3 py-2">{indicator.cognitive_function ?? "—"}</td>
                    <td className="px-3 py-2">{RAVLT_STATUS_LABELS[indicator.status]}</td>
                    <td className="px-3 py-2 text-xs text-muted-foreground">
                      {indicator.note ?? "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 break-all text-xs text-muted-foreground">
            Normas: {content.norm_source} · checksum {content.norms_checksum.slice(0, 16)}…
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Curva de aprendizagem</CardTitle>
          <CardDescription>
            Referências Esperado e Mínimo da planilha, com tabela equivalente e sem substituir a
            avaliação clínica.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <RavltExportButtons assessment={assessment} />
          <RavltChart assessment={assessment} content={content} />
        </CardContent>
      </Card>
    </>
  );
}

export default async function AssessmentDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { activeMembership, accessToken } = await getAppContext();

  if (!activeMembership) {
    notFound();
  }

  let assessment: AssessmentDetail;
  try {
    assessment = await apiRequest<AssessmentDetail>(
      `/organizations/${activeMembership.organization_id}/assessments/${id}`,
      { token: accessToken },
    );
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      notFound();
    }
    throw error;
  }

  const content = assessment.content;
  const newAssessmentHref = `${ASSESSMENT_NEW_PATHS[assessment.instrument_code]}?patient_id=${assessment.patient_id}`;

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <Button asChild variant="ghost" size="sm" className="-ml-2">
          <Link href="/app/assessments">
            <ArrowLeft aria-hidden="true" />
            Correção de testes
          </Link>
        </Button>
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-semibold tracking-tight">
            {assessment.instrument_name} — correção concluída
          </h1>
          <Badge variant="secondary">
            <ClipboardCheck aria-hidden="true" />
            Concluída
          </Badge>
        </div>
        <p className="text-sm text-muted-foreground">
          Paciente{" "}
          <Link
            href={`/app/patients/${assessment.patient_id}`}
            className="font-medium text-foreground hover:underline"
          >
            {assessment.patient_name}
          </Link>{" "}
          · Aplicação em {formatIsoDate(assessment.application_date)} · Idade na aplicação:{" "}
          {assessment.age_at_application}
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Identificação</CardTitle>
          <CardDescription>Dados registrados na aplicação.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-1 text-sm sm:grid-cols-2">
          <p>
            <span className="text-muted-foreground">Formulário: </span>
            {assessmentFormLabel(content.form)}
          </p>
          <p>
            <span className="text-muted-foreground">Versão/adaptação: </span>
            {assessment.instrument_version}
          </p>
          <p>
            <span className="text-muted-foreground">Respondente: </span>
            {assessment.respondent}
          </p>
          <p>
            <span className="text-muted-foreground">Salva em: </span>
            {formatDate(assessment.created_at)}
          </p>
          <p className="break-all sm:col-span-2">
            <span className="text-muted-foreground">Hash do conteúdo: </span>
            <code className="text-xs">{assessment.content_hash.slice(0, 16)}…</code>
          </p>
        </CardContent>
      </Card>

      {content.instrument_code === "ravlt" ? (
        <RavltResult assessment={assessment} content={content} />
      ) : content.instrument_code === "rias2" ? (
        <Rias2Result content={content} />
      ) : (
        <VinelandResult content={content} />
      )}

      <Card>
        <CardHeader className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <CardTitle>Interpretação do profissional</CardTitle>
            <CardDescription>Leitura clínica autoral registrada na correção.</CardDescription>
          </div>
          <Button asChild variant="outline">
            <Link href={newAssessmentHref}>
              <FilePlus2 aria-hidden="true" />
              Nova correção
            </Link>
          </Button>
        </CardHeader>
        <CardContent>
          <p className="whitespace-pre-wrap text-sm leading-relaxed">
            {content.interpretation || "Interpretação não informada nesta correção."}
          </p>
        </CardContent>
      </Card>

      <Alert tone="info">
        <p>
          Correção registrada com dados conferidos pelo profissional. O sistema não estima normas,
          não classifica clinicamente, não assina e não entrega documentos.
        </p>
      </Alert>
    </div>
  );
}
