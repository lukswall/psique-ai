# Testes

## 1. Estratégia

| Camada | Ferramenta | Escopo | Estado |
|---|---|---|---|
| Unitário web | Vitest | Funções, validadores, rotas e formatação | Ativo |
| Componente | RTL + vitest-axe | Formulários, navegação, estados e acessibilidade | Ativo |
| Unitário API | Pytest | Domínio, schemas e autorização | Ativo |
| Integração API | Pytest + HTTPX + PostgreSQL | Serviços, migrations e RLS | Ativo |
| Contrato | OpenAPI | Compatibilidade web/API | Planejado |
| E2E | Playwright | Jornadas críticas no staging | Planejado |
| IA | Pytest + mocks | Schema, injeção, evidências e regressão | Futuro |

## 2. Estado atual (Sprint 1)

| Suíte | Testes | Cobertura |
|---|---|---|
| Web (`vitest`) | 97 em 15 arquivos | 98,66% statements/lines, 95,26% branches, 97,97% functions |
| API (`pytest`) | 102 | 97,41% statements |

- Os testes de RLS usam dois usuários sintéticos e cobrem isolamento entre organizações, convites, papéis e auditoria.
- O frontend exclui da cobertura a composição server-side e o glue de framework: `src/app/**/page.tsx`, layouts, `error.tsx`, `src/proxy.ts` e clientes de servidor/Supabase. Fluxos de cliente, regras puras e componentes são testados.
- Comandos:

```powershell
pnpm --filter web test:coverage
pnpm --filter web lint
pnpm --filter web typecheck
pnpm --filter web build

cd apps/api
uv run pytest --cov=app --cov-fail-under=80
uv run ruff check .
uv run ruff format --check .
uv run mypy app
```

## 3. Cobertura

- 80% de código novo.
- 90%+ em autorização, documentos, assinatura, entrega e limites.
- Ratchet: a cobertura não pode cair.
- Testes sem asserção real não contam.
- A cobertura web é medida por `@vitest/coverage-v8`, com gate no `vitest.config.mts`.

## 4. Dados

- Apenas dados sintéticos.
- Fábricas determinísticas.
- Nenhum dado real em CI, preview ou IA.
- Limpeza garantida por teste; os testes de RLS rodam em transação com rollback.
- `email-validator` rejeita domínios `.test`; use `@example.com`.

## 5. Testes de IA (planejado)

- Schema obrigatório.
- Nenhuma claim sem evidência.
- Injeção de prompt não altera comportamento.
- Isolamento entre organizações.
- Regressão com conjunto dourado.
- Custo e timeout controlados.

## 6. Acessibilidade

- axe em componentes e E2E.
- Navegação por teclado.
- Foco visível.
- Contraste.
- Zero violação crítica no CI.

## 7. Segurança

- Testes de IDOR e troca de tenant em organizações, membros, convites e auditoria.
- Validação de upload.
- Rate limit.
- Headers e CORS.
- Webhooks com assinatura inválida.
- gitleaks no push para `main` e no agendamento semanal.

## 8. Gates de CI

| Workflow | Verificações |
|---|---|
| CI Web | `pnpm format:check`, lint, typecheck, testes com cobertura e build |
| CI API | Ruff, `ruff format --check`, Mypy e Pytest com cobertura mínima de 80% |
| Security | gitleaks (push/semanal), CodeQL e dependency review quando habilitados |
| Vercel | Preview de `web` e `api` em cada PR |

Observações:

- PRs do Dependabot pulam o gitleaks porque o token restrito recebe 403 ao listar commits via API. O scan continua no `main` e no agendamento semanal.
- O dependency review exige GitHub Advanced Security em repositório privado e só roda com `DEPENDENCY_REVIEW_ENABLED=true`.
- E2E smoke em `main` entra quando o harness Playwright for criado.

## 9. Definition of Done

- Testes relevantes passando.
- Cobertura adequada.
- Sem segredos ou dados reais.
- Documentação atualizada.
- Revisão do Reviewer.
- `PROGRESS.md` atualizado.
