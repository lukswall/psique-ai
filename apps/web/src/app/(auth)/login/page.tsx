import type { Metadata } from "next";

import { LoginForm } from "@/components/auth/login-form";
import { Alert } from "@/components/ui/alert";
import { safeNextPath } from "@/lib/auth/routes";

export const metadata: Metadata = {
  title: "Entrar",
};

// A página depende de searchParams para o destino pós-login.
export const instant = false;

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const params = await searchParams;
  const nextPath = safeNextPath(params.next);

  return (
    <div className="space-y-4">
      {params.error === "auth_callback" ? (
        <Alert tone="error">
          Não foi possível confirmar seu acesso. O link pode ter expirado. Tente entrar novamente ou
          solicite um novo convite.
        </Alert>
      ) : null}
      <LoginForm nextPath={nextPath} />
    </div>
  );
}
