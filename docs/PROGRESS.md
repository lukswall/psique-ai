# Progresso

## Estado atual

**Sprint 0 concluído no escopo local.** Fundação criada e validada. Supabase, Sonar e Sentry ainda não conectados; Vercel conectado com deploy verde em `psique-ai`, `web` e `api` (revisar se os três projetos são necessários).

## Concluído

- Decisão D1 executada: novo repositório local `psique-ai`, sem alterar o projeto antigo.
- Toolchain: pnpm 12.26.0, uv 0.13.12, Python 3.12.16, Node 24.
- Monorepo com `apps/web`, `apps/api`, `docs`, `.github`, `.opencode`.
- Next.js 16.4.6, React 19.3.1, Tailwind 4.3.5, shadcn/ui com Radix.
- Página inicial em português, acessível, com identidade do produto.
- Vitest + RTL + vitest-axe: 5 testes passando, 100% de cobertura (gate mínimo de 80%).
- FastAPI 0.165.1, Pydantic 2.14.4, SQLAlchemy 2.1.9, Alembic.
- Healthcheck, request ID, CORS, logging e tratamento básico.
- Headers de segurança no Next.js (CSP, HSTS em produção, frame deny) e na API.
- Modelos iniciais: organizations, users, memberships, audit_events.
- Migration inicial `0001_initial`.
- Baseline de RLS deny-all em `0002_enable_rls` para as tabelas iniciais.
- Pytest: 9 testes passando, 97% de cobertura.
- Ruff e Mypy strict passando.
- Documentação inicial e ADRs.
- Workflows de CI, segurança, Sonar e Dependabot.
- Templates de PR e issues.
- Storybook 11 com addon de acessibilidade e stories de Button, Badge e Card.
- Agentes OpenCode configurados.
- Repositório privado criado e `main` publicado em `https://github.com/lukswall/psique-ai`.
- CI Web, CI API e Security verdes no GitHub Actions; gitleaks ativo e CodeQL/dependency review condicionados ao GHAS.
- Security corrigido: permissão `pull-requests: read` para o gitleaks e dependency review condicionado ao GHAS.
- Security em PR validado no PR #12: gitleaks passou; CodeQL e dependency review ignorados por falta de GHAS.
- Dependabot: PRs #1–#9 revisados e mergeados; lockfile reparado e versões incompatíveis revertidas (TypeScript 5.9, ESLint 9, `@types/node` 24).
- Vercel: projetos `psique-ai`, `web` e `api` concluíram deploy no commit `c03af21`; Node.js fixado em `24.x` via `engines.node`.
- Corrigido o e-mail de autor dos commits para o endereço noreply do GitHub, permitindo ao Vercel identificar o autor.

## Validações executadas

| Comando | Resultado |
|---|---|
| `pnpm install --frozen-lockfile` | OK |
| `pnpm peers check` | Sem conflitos |
| `pnpm --filter web typecheck` | OK |
| `pnpm --filter web test:coverage` | 5 testes, 100% |
| `pnpm --filter web lint` | OK |
| `pnpm audit --audit-level high` | Sem vulnerabilidades conhecidas |
| PR #12 (Dependabot) | CI Web/API/Security verdes |
| Vercel (commit `c03af21`) | `psique-ai`, `web` e `api` com deploy concluído |
| `pnpm --filter web build` | OK |
| `pnpm --filter web build-storybook` | OK |
| `uv sync --frozen` | OK |
| `uv run ruff check .` | OK |
| `uv run ruff format --check .` | OK |
| `uv run mypy app` | OK |
| `uv run pytest --cov=app` | 9 testes, 97% |
| `uv run alembic history` | Cadeia `0001_initial` → `0002_enable_rls` válida |
| YAML dos workflows | OK |

## Bloqueios

- Docker Desktop não estava em execução; migration não aplicada em PostgreSQL real.
- Projeto Supabase staging não criado (requer conta/credenciais).
- Sonar, Sentry, IA, assinatura e pagamento não configurados.
- CodeQL e dependency review exigem GitHub Advanced Security em repositório privado; jobs condicionados a `CODESCAN_ENABLED`.
- Sonar aguarda `SONAR_ENABLED` e token.
- Vercel: três projetos conectados (`psique-ai`, `web`, `api`); revisar se todos são necessários.
- PRs #10–#13 do Dependabot (actions) abertos; aguardam revisão e autorização de merge.
- Sem dados reais; nenhum piloto clínico.

## Próximo passo

1. Revisar se os três projetos Vercel são necessários; manter apenas os que têm função definida.
2. Revisar e autorizar (ou recusar) os PRs #10–#13 do Dependabot.
3. Subir PostgreSQL local (Docker) ou criar Supabase staging e rodar `alembic upgrade head`.
4. Criar projeto Supabase staging e configurar Auth/RLS.
5. Conectar Sonar e Sentry.
6. Implementar identidade/tenancy de ponta a ponta (Sprint 1).

## Decisões recentes

- D1: novo repositório local, projeto antigo preservado.
- shadcn/ui ajustado para Radix (o CLI atual gerou Base UI por padrão).
- Python 3.12 fixado via uv; venv 3.14 do projeto antigo não reutilizado.
- Vercel Hobby apenas para protótipo; Pro antes de piloto comercial.
- Dependabot não atualiza majors de TypeScript, ESLint e `@types/node` automaticamente; revisão manual.
- Cobertura web com gate de 80%; stories e testes excluídos do cálculo.
- Commits usam o e-mail noreply do GitHub (`72487168+lukswall@users.noreply.github.com`) para o Vercel associar o autor.
- Vercel usa Node.js `24.x` via `engines.node`, alinhado ao CI.
