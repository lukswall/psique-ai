import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ShieldCheck } from "lucide-react";

import { OnboardingForm } from "@/components/onboarding/onboarding-form";
import { getMe } from "@/lib/auth/context";

export const metadata: Metadata = {
  title: "Configurar organização",
};

// O onboarding depende da sessão e do estado da API para cada usuário.
export const instant = false;

export default async function OnboardingPage() {
  const { me } = await getMe();

  if (!me.needs_onboarding) {
    redirect("/app");
  }

  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b">
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between px-6 py-4">
          <Link href="/" className="text-lg font-semibold tracking-tight">
            Psique AI
          </Link>
          <span className="text-xs text-muted-foreground">Configuração inicial</span>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-8 px-6 py-10 lg:flex-row lg:items-start lg:py-16">
        <section className="max-w-md space-y-4">
          <p className="text-sm font-medium text-primary">Primeiro acesso</p>
          <h1 className="text-3xl font-semibold tracking-tight text-balance">
            Crie o espaço da sua organização
          </h1>
          <p className="text-muted-foreground">
            Você será o proprietário deste espaço. O CRP é obrigatório para criar a organização e,
            mais adiante, para emitir documentos clínicos.
          </p>
          <div className="flex items-start gap-3 rounded-lg border bg-muted/40 p-4 text-sm">
            <ShieldCheck aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-primary" />
            <p>
              O Psique AI não valida seu registro junto ao conselho nesta fase. A conferência do CRP
              é responsabilidade do profissional.
            </p>
          </div>
        </section>

        <section className="w-full max-w-xl rounded-xl border bg-card p-6 shadow-sm">
          <OnboardingForm defaultFullName={me.user?.full_name ?? ""} email={me.user?.email ?? ""} />
        </section>
      </main>
    </div>
  );
}
