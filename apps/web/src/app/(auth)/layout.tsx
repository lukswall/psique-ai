import Link from "next/link";
import type { ReactNode } from "react";
import { ShieldCheck } from "lucide-react";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
      <aside className="hidden flex-col justify-between bg-primary p-10 text-primary-foreground lg:flex">
        <Link href="/" className="text-lg font-semibold tracking-tight">
          Psique AI
        </Link>
        <div className="max-w-md space-y-4">
          <ShieldCheck aria-hidden="true" className="size-8" />
          <p className="text-2xl font-semibold leading-snug text-balance">
            Documentação clínica com autoria, revisão e assinatura sob responsabilidade do
            profissional.
          </p>
          <p className="text-sm text-primary-foreground/80">
            A IA organiza o que você registrou. Ela não diagnostica, não classifica e não assina.
          </p>
        </div>
        <p className="text-xs text-primary-foreground/70">
          Ambiente de desenvolvimento. Use apenas dados sintéticos.
        </p>
      </aside>

      <main className="flex min-h-screen flex-col">
        <header className="flex items-center justify-between px-6 py-4 lg:hidden">
          <Link href="/" className="text-lg font-semibold tracking-tight">
            Psique AI
          </Link>
        </header>
        <div className="flex flex-1 items-center justify-center px-6 py-10">
          <div className="w-full max-w-md">{children}</div>
        </div>
        <footer className="px-6 py-4 text-center text-xs text-muted-foreground">
          Ao continuar, você concorda com o uso responsável da plataforma. Nenhum dado real de
          paciente deve ser inserido nesta fase.
        </footer>
      </main>
    </div>
  );
}
