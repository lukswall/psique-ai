import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { PatientForm } from "@/components/app/patient-form";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getAppContext } from "@/lib/auth/context";

// Página autenticada: depende de sessão e API por requisição.
export const instant = false;

export const metadata: Metadata = {
  title: "Novo paciente",
};

export default async function NewPatientPage() {
  const { activeMembership } = await getAppContext();

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="space-y-2">
        <Button asChild variant="ghost" size="sm" className="-ml-2">
          <Link href="/app/patients">
            <ArrowLeft aria-hidden="true" />
            Pacientes
          </Link>
        </Button>
        <h1 className="text-2xl font-semibold tracking-tight">Novo paciente</h1>
        <p className="text-sm text-muted-foreground">
          Use apenas dados sintéticos. Nenhum documento é assinado ou entregue nesta etapa.
        </p>
      </div>

      {activeMembership ? (
        <Card>
          <CardHeader>
            <CardTitle>Dados mínimos</CardTitle>
            <CardDescription>
              Nome e data de nascimento são obrigatórios. Contato é opcional.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <PatientForm organizationId={activeMembership.organization_id} />
          </CardContent>
        </Card>
      ) : (
        <Alert tone="info">Crie ou selecione uma organização antes de cadastrar pacientes.</Alert>
      )}
    </div>
  );
}
