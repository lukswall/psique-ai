# Progresso

## Estado atual

**Sprint 0 em andamento.** Fundação local criada e validada. Serviços externos ainda não conectados.

## Concluído

- Decisão D1 executada: novo repositório local `psique-ai`, sem alterar o projeto antigo.
- Toolchain: pnpm 12.26.0, uv 0.13.12, Python 3.12.16, Node 24.
- Monorepo com `apps/web`, `apps/api`, `docs`, `.github`, `.opencode`.
- Next.js 16.4.6, React 19.3.0, Tailwind 4.3.3, shadcn/ui com Radix.
- Página inicial em português, acessível, com identidade do produto.
- Vitest + RTL + vitest-axe: 2 testes passando.
- FastAPI 0.165.1, Pydantic 2.14.4, SQLAlchemy 2.1.9, Alembic.
- Healthcheck, request ID, CORS, logging e tratamento básico.
- Modelos iniciais: organizations, users, memberships, audit_events.
- Migration inicial `0001_initial`.
- Pytest: 8 testes passando, 97% de cobertura.
- Ruff e Mypy strict passando.
- Documentação inicial e ADRs.
- Workflows de CI, segurança, Sonar e Dependabot.
- Templates de PR e issues.
- Agentes OpenCode configurados.

## Validações executadas

| Comando | Resultado |
|---|---|
| `pnpm --filter web typecheck` | OK |
| `pnpm --filter web test` | 2 testes OK |
| `pnpm --filter web lint` | OK |
| `pnpm --filter web build` | OK |
| `uv run ruff check .` | OK |
| `uv run mypy app` | OK |
| `uv run pytest --cov=app` | 8 testes, 97% |

## Bloqueios

- Repositório remoto no GitHub não criado (requer autorização de conta).
- Projeto Supabase staging não criado (requer conta/credenciais).
- Vercel, Sonar, Sentry, IA, assinatura e pagamento não configurados.
- CI não executado em GitHub Actions.
- Sem dados reais; nenhum piloto clínico.

## Próximo passo

1. Autorizar criação do repositório remoto privado e push inicial.
2. Criar projeto Supabase staging e configurar Auth/RLS.
3. Conectar CI e Sonar.
4. Implementar identidade/tenancy de ponta a ponta (Sprint 1).

## Decisões recentes

- D1: novo repositório local, projeto antigo preservado.
- shadcn/ui ajustado para Radix (o CLI atual gerou Base UI por padrão).
- Python 3.12 fixado via uv; venv 3.14 do projeto antigo não reutilizado.
- Vercel Hobby apenas para protótipo; Pro antes de piloto comercial.
