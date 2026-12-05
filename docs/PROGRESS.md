# Progresso

## Estado atual

**Sprint 1 concluído e mergeado no `main`; validação ponta a ponta no staging pendente.** Identidade, organização, papéis, convites, CRP, RLS e o frontend correspondente estão implementados. O build de produção do Next.js passou e a suíte web tem 97 testes com 98,66% de cobertura.

A suíte completa do backend foi reexecutada em 04/12/2026: **102 testes passando** e **97,41% de cobertura** (gate de 80% aprovado). O Sprint 1 foi mergeado no `main` em `5bb8df3` (PR #14) e o PR #12 do Dependabot também foi mergeado. O hardening do CI entrou pelo PR #15 (`12a382c`), seguido dos PRs #10, #11 e #13 do Dependabot em 05/12/2026; o gitleaks v3 rodou com sucesso no `main`.

## Sprint 1 — concluído

### Backend

- Configuração `SUPABASE_URL`, `SUPABASE_JWT_AUD`, `SUPABASE_SERVICE_ROLE_KEY` e `FRONTEND_URL`.
- Validação de JWT via JWKS (`ES256`/`RS256`), issuer e audience, sem JWT secret.
- Sessão autenticada por transação com `SET LOCAL ROLE authenticated` e `request.jwt.claims`.
- Envelope padronizado de erros e `request_id`.
- Endpoints `/me`, organizações, membros e convites.
- Serviço de auditoria para criação de organização, convites, papéis e remoções.
- Cliente da Admin API do Supabase para `generateLink` com `service_role` apenas no backend.
- CRP em `users.crp_number` + `users.crp_uf`, obrigatório na criação da organização.
- Convites com expiração de 7 dias, revogação, aceite único e validação de e-mail.
- Proteção do `owner` contra remoção e rebaixamento.

### Banco e RLS

- `0003_identity_tenancy`: CRP, invites, constraints e índices.
- `0004_rls_policies`: funções `security definer`, policies, grants e trigger de proteção do owner.
- `0005_enable_rls_invites`: habilita RLS em `invites`.
- `0006_invite_discovery`: convidado enxerga a organização do convite; ator enxerga o próprio evento de auditoria.
- Migrations `0001` → `0006` aplicadas no PostgreSQL local e no Supabase staging.
- RLS validada no staging com dois usuários sintéticos:
  - membro enxerga a própria organização e o próprio evento de auditoria;
  - psicólogo não consegue criar convite;
  - usuário de outra organização não enxerga dados;
  - convite pendente aparece para o convidado antes do aceite.

### Frontend

- `@supabase/supabase-js` e `@supabase/ssr` adicionados.
- Clientes Supabase para navegador e servidor com cookies.
- `proxy.ts` renova a sessão e protege `/app` e `/onboarding`.
- Páginas `/login`, `/signup`, `/forgot-password`, `/reset-password` e `/auth/callback`.
- Callback trata `code`, `token_hash` e tokens no hash (convite/recuperação).
- Callback limpa tokens e código da URL/histórico antes de redirecionar.
- Onboarding com nome, organização, CRP e UF; validação no cliente e no servidor.
- Shell autenticado com navegação, seletor de organização, papel, avatar e logout.
- Visão geral com convites pendentes e aceite no app.
- `/app/invites`: criação, link copiável, estado de usuário existente e revogação.
- `/app/settings/organization`: edição do nome, lista de membros, troca de papel e remoção.
- Estados de carregamento, erro, vazio e sucesso em português.
- CSP atualizada para permitir a API e o projeto Supabase configurados.
- Página inicial atualizada para o Sprint 1 e com CTAs de entrar/criar conta.
- Acessibilidade: labels, `aria-invalid`, `aria-describedby`, `aria-live`, foco visível e axe nos testes.

## Validações executadas

| Comando | Resultado |
|---|---|
| `pnpm --filter web lint` | OK |
| `pnpm --filter web typecheck` | OK |
| `pnpm --filter web test:coverage` | 97 testes, 98,66% statements/lines, 95,26% branches |
| `pnpm --filter web build` | OK — 13 rotas; `proxy.ts` reconhecido como Proxy |
| `uv run ruff check .` | OK (última execução) |
| `uv run ruff format --check .` | OK (última execução) |
| `uv run mypy app` | OK (última execução) |
| `uv run pytest --cov=app --cov-fail-under=80` | 102 testes, 97,41% de cobertura |
| `alembic upgrade head` local | OK — `0001` → `0006` |
| `alembic upgrade head` Supabase staging | OK — `0004` → `0006` |
| Smoke test de RLS no staging | OK — isolamento e convite validados |
| `pnpm --filter web test` | 97 testes passando |
| `git push` + PR | OK — PR #14 mergeado em `5bb8df3` |
| PR #15 (CI hardening) | Mergeado em `12a382c`; Dependabot #10/#11/#13 mergeados em 05/12/2026 |
| gitleaks v3 no `main` | OK — job `secrets` executou a action v3 com sucesso |

## Sprint 0 — histórico

- Repositório privado `https://github.com/lukswall/psique-ai`, `main` em `ac1f0c3`.
- Toolchain: pnpm 12.26.0, uv 0.13.12, Python 3.12.16, Node 24.
- Next.js 16.4.6, React 19.3.1, Tailwind 4.3.5, shadcn/ui com Radix.
- FastAPI, Pydantic, SQLAlchemy e Alembic.
- Healthcheck, request ID, CORS, logging, headers de segurança e tratamento de erros.
- Modelos iniciais e migrations `0001`/`0002`.
- CI Web, CI API e Security verdes; gitleaks ativo.
- Storybook 11 com addon de acessibilidade.
- Supabase staging conectado por conexão direta (porta 5432).
- Vercel com projetos `psique-ai`, `web` e `api`; consolidação concluída em 05/12/2026 (web renomeado para `psique-ai`, projeto da raiz removido).

## Bloqueios

- Validação ponta a ponta no staging ainda não foi feita pelo navegador (cadastro → onboarding → convite → aceite).
- Formato oficial do CRP e matriz final de acesso a dados clínicos aguardam revisão humana/jurídica.
- Envio de e-mail transacional próprio não configurado; em staging o link do convite é exibido ao admin.
- Sonar, Sentry, IA, assinatura e pagamento não configurados.
- Vercel consolidada em 05/12/2026: `psique-ai` (root `apps/web`) e `api`; projeto legado da raiz removido.
- Deploy de produção do Sprint 1 ainda não foi executado; previews da Vercel estão verdes.

## Próximo passo

1. Validar o fluxo completo no staging com dois usuários sintéticos, incluindo o link de convite e o callback.
2. Confirmar os checks da Vercel após a consolidação (projeto `psique-ai`, root `apps/web`) — previews verdes nos PRs #10/#11/#13.
3. Planejar o Sprint 2 (pacientes, consentimentos e casos) sem avançar automaticamente.

## Decisões recentes

- RLS aplicada com `SET LOCAL ROLE authenticated` + claims por transação, validada no staging.
- Convites usam `generateLink` no backend; `service_role` nunca vai ao navegador.
- `owner` único por organização, protegido por trigger; transferência de propriedade fora do Sprint 1.
- CRP provisoriamente validado como 4–6 dígitos + UF; confirmar formato oficial antes de bloquear emissão.
- Frontend usa a primeira membership ativa e permite troca por cookie quando há mais de uma.
- Cobertura web exclui composição server-side e glue de framework; fluxos de cliente, regras e componentes são testados.
- `proxy.ts` substitui `middleware.ts` no Next.js 16.
