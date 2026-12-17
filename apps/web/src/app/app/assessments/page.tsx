import type { Metadata } from "next";
import Link from "next/link";
import { ClipboardCheck, ClipboardList, History, Info } from "lucide-react";

import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ApiError, apiRequest } from "@/lib/api/client";
import type { AssessmentSummary } from "@/lib/api/types";
import {
  ASSESSMENT_CATEGORIES,
  ASSESSMENT_INSTRUMENTS,
  assessmentFormLabel,
  assessmentStatusLabel,
} from "@/lib/assessments";
import { getAppContext } from "@/lib/auth/context";
import { formatDate, formatIsoDate } from "@/lib/format";

// Página autenticada: depende de sessão e API por requisição.
export const instant = false;

export const metadata: Metadata = {
  title: "Correção de testes",
};

const INSTRUMENT_PATHS: Record<string, string> = {
  vineland: "/app/assessments/vineland/new",
  rias2: "/app/assessments/rias2/new",
  ravlt: "/app/assessments/ravlt/new",
};

export default async function AssessmentsPage() {
  const { activeMembership, accessToken } = await getAppContext();

  if (!activeMembership) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Organização necessária</CardTitle>
          <CardDescription>
            Crie ou selecione uma organização para corrigir testes psicológicos.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  let recent: AssessmentSummary[] = [];
  let historyUnavailable = false;
  try {
    recent = await apiRequest<AssessmentSummary[]>(
      `/organizations/${activeMembership.organization_id}/assessments?limit=10`,
      { token: accessToken },
    );
  } catch (error) {
    if (error instanceof ApiError && error.status >= 500) {
      historyUnavailable = true;
      recent = [];
    } else {
      throw error;
    }
  }

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <p className="text-sm font-medium text-primary">Avaliação</p>
        <h1 className="text-2xl font-semibold tracking-tight">Correção de testes</h1>
        <p className="max-w-2xl text-sm text-muted-foreground">
          Instrumentos padronizados da organização {activeMembership.organization_name}. O resultado
          é calculado com as regras validadas de cada teste e conferido pelo profissional.
        </p>
      </div>

      <div className="flex items-start gap-3 rounded-lg border border-dashed bg-background p-4 text-sm text-muted-foreground">
        <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
        <p>
          <strong className="font-medium text-foreground">Conversões oficiais.</strong> Escores
          normativos devem ser transcritos das tabelas licenciadas do instrumento. O sistema não
          estima, interpola ou inventa resultados.
        </p>
      </div>

      {ASSESSMENT_CATEGORIES.map((category) => {
        const instruments = ASSESSMENT_INSTRUMENTS.filter(
          (instrument) => instrument.category === category.slug,
        );

        if (instruments.length === 0) {
          return null;
        }

        const headingId = `assessment-category-${category.slug}`;

        return (
          <section key={category.slug} className="space-y-3" aria-labelledby={headingId}>
            <div className="flex items-center gap-2">
              <ClipboardList aria-hidden="true" className="size-4 text-primary" />
              <h2 id={headingId} className="text-base font-semibold">
                {category.label}
              </h2>
            </div>

            <div className="grid gap-3">
              {instruments.map((instrument) => {
                const available = instrument.status === "available";
                const href = INSTRUMENT_PATHS[instrument.slug];

                return (
                  <Card key={instrument.slug}>
                    <CardContent className="flex flex-wrap items-center justify-between gap-4">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-medium">{instrument.name}</p>
                          <Badge variant={available ? "secondary" : "outline"}>
                            {assessmentStatusLabel(instrument.status)}
                          </Badge>
                        </div>
                        <p className="text-sm text-muted-foreground">{instrument.description}</p>
                      </div>
                      {available && href ? (
                        <Button asChild>
                          <Link href={href}>
                            <ClipboardCheck aria-hidden="true" />
                            Abrir correção
                          </Link>
                        </Button>
                      ) : (
                        <Button type="button" variant="outline" disabled>
                          <ClipboardCheck aria-hidden="true" />
                          Abrir correção
                        </Button>
                      )}
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </section>
        );
      })}

      <section className="space-y-3" aria-labelledby="assessment-history">
        <div className="flex items-center gap-2">
          <History aria-hidden="true" className="size-4 text-primary" />
          <h2 id="assessment-history" className="text-base font-semibold">
            Correções recentes
          </h2>
        </div>

        {historyUnavailable ? (
          <Alert tone="info">
            <p>Não foi possível carregar o histórico de correções neste momento.</p>
          </Alert>
        ) : recent.length === 0 ? (
          <Card>
            <CardContent className="py-6 text-sm text-muted-foreground">
              Nenhuma correção salva ainda. Abra o Vineland-3, o RIAS-2 ou o RAVLT para registrar a
              primeira.
            </CardContent>
          </Card>
        ) : (
          <ul className="space-y-2">
            {recent.map((assessment) => (
              <li
                key={assessment.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-md border bg-background px-4 py-3"
              >
                <div className="space-y-0.5">
                  <Link
                    href={`/app/assessments/${assessment.id}`}
                    className="font-medium hover:underline"
                  >
                    {assessment.instrument_name} — {assessment.patient_name}
                  </Link>
                  <p className="text-xs text-muted-foreground">
                    {assessmentFormLabel(assessment.form)} · aplicação em{" "}
                    {formatIsoDate(assessment.application_date)} · {assessment.primary_score_label}{" "}
                    {assessment.primary_score}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="outline">Salva em {formatDate(assessment.created_at)}</Badge>
                  <Button asChild variant="ghost" size="sm">
                    <Link href={`/app/assessments/${assessment.id}`}>Abrir</Link>
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
