import Link from "next/link";
import { ArrowRight, CheckCircle2, FileText, ShieldCheck, Sparkles } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const pillars = [
  {
    icon: Sparkles,
    title: "IA com evidências",
    description:
      "A IA organiza e reescreve apenas o que o profissional registrou. Toda sugestão precisa de evidência ou é marcada como lacuna.",
  },
  {
    icon: FileText,
    title: "Documento determinístico",
    description:
      "Templates versionados geram DOCX e PDF previsíveis. A IA não controla layout, cabeçalho, rodapé ou formatação final.",
  },
  {
    icon: ShieldCheck,
    title: "Assinatura e entrega auditáveis",
    description:
      "Aprovação, assinatura, exportação e entrega deixam trilha de auditoria. Nenhum documento sai sem autorização do profissional.",
  },
];

const sprintItems = [
  "Cadastro, login e recuperação de senha",
  "Organização criada no primeiro acesso",
  "Convites com papéis e aceite no app",
  "CRP obrigatório para criar a organização",
  "Isolamento por organização com RLS testada",
  "Auditoria das ações de identidade e tenancy",
];

export default function Home() {
  return (
    <div className="flex min-h-screen flex-col">
      <header className="border-b">
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-4">
          <Link href="/" className="text-lg font-semibold tracking-tight">
            Psique AI
          </Link>
          <nav
            aria-label="Navegação principal"
            className="flex items-center gap-3 text-sm text-muted-foreground md:gap-6"
          >
            <a className="hidden hover:text-foreground md:inline" href="#pilares">
              Pilares
            </a>
            <a className="hidden hover:text-foreground md:inline" href="#seguranca">
              Segurança
            </a>
            <a className="hidden hover:text-foreground md:inline" href="#status">
              Status
            </a>
            <Button asChild variant="ghost" size="sm">
              <Link href="/login">Entrar</Link>
            </Button>
            <Button asChild size="sm">
              <Link href="/signup">Criar conta</Link>
            </Button>
          </nav>
        </div>
      </header>

      <main className="flex-1">
        <section className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-6 py-20">
          <Badge variant="secondary" className="w-fit">
            Sprint 1 — Identidade e tenancy
          </Badge>
          <h1 className="max-w-3xl text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
            Documentação psicológica com IA, sob controle do profissional.
          </h1>
          <p className="max-w-2xl text-lg text-muted-foreground">
            O Psique AI organiza casos, resultados corrigidos e interpretações clínicas para
            produzir laudos, relatórios e pareceres com rastreabilidade, segurança e revisão humana
            obrigatória.
          </p>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Button asChild size="lg">
              <Link href="/signup">
                Criar conta
                <ArrowRight aria-hidden="true" />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link href="/login">Entrar</Link>
            </Button>
          </div>
          <p className="text-sm text-muted-foreground">
            Nenhum dado real de paciente é usado nesta fase.
          </p>
        </section>

        <section id="pilares" aria-labelledby="pilares-titulo" className="border-y bg-muted/30">
          <div className="mx-auto w-full max-w-6xl px-6 py-16">
            <h2 id="pilares-titulo" className="text-2xl font-semibold tracking-tight">
              O que sustenta o produto
            </h2>
            <div className="mt-8 grid gap-6 md:grid-cols-3">
              {pillars.map((pillar) => (
                <Card key={pillar.title}>
                  <CardHeader>
                    <pillar.icon aria-hidden="true" className="mb-2 size-6 text-primary" />
                    <CardTitle>{pillar.title}</CardTitle>
                    <CardDescription>{pillar.description}</CardDescription>
                  </CardHeader>
                </Card>
              ))}
            </div>
          </div>
        </section>

        <section
          id="seguranca"
          aria-labelledby="seguranca-titulo"
          className="mx-auto w-full max-w-6xl px-6 py-16"
        >
          <div className="grid gap-10 md:grid-cols-2">
            <div>
              <h2 id="seguranca-titulo" className="text-2xl font-semibold tracking-tight">
                Segurança e LGPD desde o primeiro commit
              </h2>
              <p className="mt-4 text-muted-foreground">
                Dados de saúde são sensíveis. O produto nasce com isolamento por organização,
                autorização no backend, RLS no banco, storage privado e minimização de dados antes
                de qualquer chamada de IA.
              </p>
            </div>
            <Card>
              <CardHeader>
                <CardTitle>Limites explícitos</CardTitle>
                <CardDescription>O que a IA não faz neste produto.</CardDescription>
              </CardHeader>
              <CardContent>
                <ul className="space-y-2 text-sm">
                  <li>Não diagnostica, não classifica e não prescreve.</li>
                  <li>Não inventa resultados, sintomas ou referências.</li>
                  <li>Não assina, não aprova e não entrega documentos.</li>
                  <li>Não substitui o julgamento técnico e ético.</li>
                </ul>
              </CardContent>
            </Card>
          </div>
        </section>

        <section id="status" aria-labelledby="status-titulo" className="border-t bg-muted/30">
          <div className="mx-auto w-full max-w-6xl px-6 py-16">
            <h2 id="status-titulo" className="text-2xl font-semibold tracking-tight">
              Status do Sprint 1
            </h2>
            <ul className="mt-6 grid gap-3 sm:grid-cols-2">
              {sprintItems.map((item) => (
                <li key={item} className="flex items-start gap-2 text-sm">
                  <CheckCircle2
                    aria-hidden="true"
                    className="mt-0.5 size-4 shrink-0 text-primary"
                  />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>
      </main>

      <footer className="border-t">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-6 py-6 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>Projeto proprietário. Todos os direitos reservados.</p>
          <p>Feito para profissionais, com responsabilidade clínica.</p>
        </div>
      </footer>
    </div>
  );
}
