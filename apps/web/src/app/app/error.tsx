"use client";

import { useEffect } from "react";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    // O erro não é registrado com dados clínicos. Apenas sinaliza falha de carregamento.
    console.error("Falha ao carregar o painel.");
  }, [error]);

  return (
    <div className="mx-auto max-w-lg space-y-4 py-10">
      <h1 className="text-2xl font-semibold tracking-tight">Não foi possível carregar o painel</h1>
      <Alert tone="error">
        Ocorreu uma falha ao consultar seus dados. Verifique sua conexão e tente novamente.
      </Alert>
      <Button type="button" onClick={reset}>
        Tentar novamente
      </Button>
    </div>
  );
}
