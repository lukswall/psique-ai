# Sprint 1 — Identidade e Tenancy

Status: **concluído e mergeado no `main` (PR #14); validação ponta a ponta no staging pendente** (aprovado pelo humano em 03/12/2026).

## 1. Objetivo

Permitir que um profissional crie a própria organização no primeiro login, convide membros com papéis, mantenha o isolamento por tenant e tenha CRP registrado para atuar.

## 2. Critério de saída

Demo com dois usuários sintéticos:

1. Usuário A entra, cria a organização e vira `owner`.
2. A convida B como `psychologist`; B aceita e entra na mesma organização.
3. B não enxerga dados de outra organização.
4. Tentativa de acesso cruzado retorna `404`/`403`.
5. Organização não é criada sem CRP válido.
6. RLS testada com `anon`, `authenticated` e papéis diferentes.

## 3. Decisões

| ID | Decisão |
|---|---|
| D1 | A API mantém a conexão como `postgres` (migrations) e, em cada transação autenticada, executa `SET LOCAL ROLE authenticated` + `set_config('request.jwt.claims', ...)`. Validado no Supabase staging. |
| D2 | Papéis: `owner` (único), `admin` e `psychologist`. `owner` e `admin` gerenciam organização; `psychologist` atua clinicamente. |
| D3 | CRP em `users.crp_number` + `users.crp_uf`. Obrigatório na criação da organização pelo `owner`; obrigatório para emitir documento (Sprint 4). |
| D4 | Convites usam a Admin API do Supabase (`generateLink`, tipo `invite`) com `service_role` apenas no backend. Em staging, o link é devolvido ao admin; usuário já existente vê o convite pendente no app. |
| D5 | Schema suporta múltiplas organizações por usuário; a UI usa a organização ativa (primeira membership ativa) e mostra seletor quando houver mais de uma. |
| D6 | JWT validado via JWKS (ES256), sem JWT secret. |

## 4. Modelo de dados (migration 0003)

### `users`

- `crp_number` `varchar(10)` nulo.
- `crp_uf` `char(2)` nulo.
- Índice único em `lower(email)`.
- Check: `crp_uf` nulo ou UF válida; `crp_number` nulo ou 4–6 dígitos.

### `invites`

| Campo | Tipo |
|---|---|
| `id` | uuid PK |
| `organization_id` | uuid FK organizations |
| `email` | varchar(320), lowercase |
| `role` | varchar(30), `admin` ou `psychologist` |
| `expires_at` | timestamptz |
| `accepted_at` | timestamptz nulo |
| `revoked_at` | timestamptz nulo |
| `created_by` | uuid FK users |
| `created_at` | timestamptz |

- Único pendente por `(organization_id, lower(email))`.
- Índices em `organization_id` e `lower(email)`.

### `memberships`

- Check `role in ('owner','admin','psychologist')`.
- Check `status in ('active','suspended','removed')`.
- Índice único parcial: um `owner` ativo por organização.

## 5. RLS (migration 0004)

Funções `security definer` no schema `app`:

- `app.is_org_member(org uuid)`
- `app.is_org_admin(org uuid)`
- `app.shares_org_with(user_id uuid)`
- `app.create_organization(name, slug, crp_number, crp_uf)`
- `app.accept_invite(invite_id uuid)`

Policies:

| Tabela | SELECT | INSERT | UPDATE | DELETE |
|---|---|---|---|---|
| `organizations` | membro | via função | admin | — |
| `users` | próprio + membros de orgs em comum | próprio (`id = auth.uid()`) | próprio (nome/CRP) | — |
| `memberships` | membro da org | admin | admin (owner protegido) | admin (owner protegido) |
| `invites` | admin ou e-mail do convidado | admin | admin | admin |
| `audit_events` | admin da org | ator = `auth.uid()` | — | — |

- `audit_events` é append-only para `authenticated`.
- Trigger impede remover/rebaixar o `owner` e promovê-lo por update.
- `GRANT` explícito de tabelas/sequências e execução das funções para `authenticated`.

## 6. API

### Configuração

- `SUPABASE_URL`
- `SUPABASE_JWT_AUD` (default `authenticated`)
- `SUPABASE_SERVICE_ROLE_KEY` (somente convites)

### Endpoints

| Método | Rota | Quem |
|---|---|---|
| GET | `/api/v1/me` | autenticado |
| PATCH | `/api/v1/me` | autenticado |
| POST | `/api/v1/organizations` | autenticado sem org |
| GET | `/api/v1/organizations/{id}` | membro |
| PATCH | `/api/v1/organizations/{id}` | admin/owner |
| GET | `/api/v1/organizations/{id}/members` | membro |
| PATCH | `/api/v1/organizations/{id}/members/{user_id}` | admin/owner |
| DELETE | `/api/v1/organizations/{id}/members/{user_id}` | admin/owner |
| GET | `/api/v1/organizations/{id}/invites` | admin/owner |
| POST | `/api/v1/organizations/{id}/invites` | admin/owner |
| DELETE | `/api/v1/organizations/{id}/invites/{invite_id}` | admin/owner |
| POST | `/api/v1/invites/{invite_id}/accept` | autenticado com e-mail do convite |

### Erros

Formato de `docs/API.md`; `401 unauthenticated`, `403 forbidden`, `404 not_found`, `409 conflict`, `422 validation_error`.

### Auditoria

`organization.created`, `user.provisioned`, `invite.created`, `invite.revoked`, `invite.accepted`, `membership.role_changed`, `membership.removed`, `organization.updated`.

## 7. Frontend

- Adicionar `@supabase/supabase-js` e `@supabase/ssr`.
- Rotas: `/login`, `/signup`, `/forgot-password`, `/reset-password`, `/auth/callback`, `/onboarding`, `/app`, `/app/settings/organization`, `/app/invites`.
- Middleware protege `/app` e `/onboarding`; usuário sem organização vai para onboarding.
- Formulários com validação no servidor e mensagens em PT-BR.
- Acessibilidade: labels, `aria-live`, foco e axe sem violação crítica.
- `service_role` nunca no bundle do browser.

## 8. Testes

- Unitários: JWT (válido, expirado, iss/aud errados, alg proibido), papéis, CRP, convites.
- Integração: RLS com Postgres real, criação de org, aceite de convite, acesso cruzado.
- Frontend: formulários, guards, onboarding, convites; MSW + axe.
- CI: Postgres de serviço já existe; adicionar `alembic upgrade head` e bootstrap do schema `auth` para testes de RLS.
- Cobertura: 80% novo; 90% em authz/RLS/convite/CRP.

## 9. Fora de escopo

- MFA, SSO, e-mail transacional próprio, billing, Storage, pacientes/casos.
- Transferência de ownership e exclusão de organização.

## 10. Riscos

- Query fora da transação com claims bypassa RLS → dependência única + teste.
- Limite de e-mail do Supabase → `generateLink` em staging; SMTP próprio antes de produção.
- Formato oficial do CRP → validação provisória; confirmar com revisão humana antes de bloquear emissão.
- Rotação de chave JWKS → cache com TTL e refetch em `kid` desconhecido.

## 11. Definition of Done

- Testes, lint, typecheck e build verdes.
- RLS testada e documentada.
- Sem segredos nem dados reais.
- `docs/API.md`, `docs/DATABASE.md`, `docs/SECURITY.md` e `docs/PROGRESS.md` atualizados.
- Revisão humana antes de merge.
