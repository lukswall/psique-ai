import type { Metadata } from "next";
import Link from "next/link";
import { FolderOpen, Search, UserPlus, Users } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { apiRequest } from "@/lib/api/client";
import type { Patient } from "@/lib/api/types";
import { getAppContext } from "@/lib/auth/context";
import { formatIsoDate } from "@/lib/format";

// Página autenticada: depende de sessão e API por requisição.
export const instant = false;

export const metadata: Metadata = {
  title: "Pacientes",
};

export default async function PatientsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { activeMembership, accessToken } = await getAppContext();
  const params = await searchParams;
  const query = (params.q ?? "").trim();

  if (!activeMembership) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Organização necessária</CardTitle>
          <CardDescription>
            Crie ou selecione uma organização para cadastrar pacientes.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const search = query ? `?query=${encodeURIComponent(query)}` : "";
  const patients = await apiRequest<Patient[]>(
    `/organizations/${activeMembership.organization_id}/patients${search}`,
    { token: accessToken },
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <p className="text-sm font-medium text-primary">Clínica</p>
          <h1 className="text-2xl font-semibold tracking-tight">Pacientes</h1>
          <p className="text-sm text-muted-foreground">
            Cadastros sintéticos da organização {activeMembership.organization_name}.
          </p>
        </div>
        <Button asChild>
          <Link href="/app/patients/new">
            <UserPlus aria-hidden="true" />
            Novo paciente
          </Link>
        </Button>
      </div>

      <Card>
        <CardContent>
          <form className="flex flex-wrap gap-2" role="search">
            <label htmlFor="patient-search" className="sr-only">
              Buscar paciente por nome
            </label>
            <Input
              id="patient-search"
              name="q"
              type="search"
              defaultValue={query}
              placeholder="Buscar por nome"
              className="max-w-sm"
            />
            <Button type="submit" variant="outline">
              <Search aria-hidden="true" />
              Buscar
            </Button>
          </form>
        </CardContent>
      </Card>

      {patients.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
            <Users aria-hidden="true" className="size-10 text-muted-foreground" />
            <div className="space-y-1">
              <p className="font-medium">
                {query ? "Nenhum paciente encontrado" : "Nenhum paciente cadastrado"}
              </p>
              <p className="text-sm text-muted-foreground">
                {query
                  ? "Revise a busca ou cadastre um novo paciente."
                  : "Comece cadastrando um paciente sintético para testar o fluxo de laudo."}
              </p>
            </div>
            <Button asChild variant="outline">
              <Link href="/app/patients/new">
                <UserPlus aria-hidden="true" />
                Cadastrar paciente
              </Link>
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3">
          {patients.map((patient) => (
            <Card key={patient.id}>
              <CardContent className="flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1">
                  <Link
                    href={`/app/patients/${patient.id}`}
                    className="font-medium hover:underline"
                  >
                    {patient.full_name}
                  </Link>
                  <p className="text-sm text-muted-foreground">
                    Nascimento: {formatIsoDate(patient.birth_date)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={patient.active_consent ? "secondary" : "outline"}>
                    {patient.active_consent ? "Consentimento ativo" : "Sem consentimento"}
                  </Badge>
                  <Button asChild variant="ghost" size="sm">
                    <Link href={`/app/patients/${patient.id}`}>
                      <FolderOpen aria-hidden="true" />
                      Abrir
                    </Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
