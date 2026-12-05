# DevOps

## 1. Ambientes

| Ambiente | Uso | Dados |
|---|---|---|
| Local | Desenvolvimento | Sintéticos |
| Preview | PR | Sintéticos |
| Staging | Validação | Sintéticos |
| Produção | Clientes | Reais, com controles |

Projetos Supabase separados para staging e produção. Preview nunca acessa produção.

## 2. CI

| Workflow | Gatilho | Conteúdo |
|---|---|---|
| `ci-web` | PR/main | lint, typecheck, testes, build, cobertura |
| `ci-api` | PR/main | Ruff, Mypy, Pytest, cobertura |
| `security` | PR/agendado | CodeQL e dependency review (quando GHAS habilitado), gitleaks |
| `sonar` | após testes | scan e quality gate (quando habilitado) |
| `e2e` | main/label | Playwright com dados sintéticos (planejado) |
| `deploy-api` | main/tag | Docker, GHCR, deploy, migrations (planejado) |
| `release` | tag | changelog e release (planejado) |

CodeQL e dependency review em repositório privado exigem GitHub Advanced Security. O CodeQL fica condicionado a `CODESCAN_ENABLED=true`; o dependency review exige GHAS e `DEPENDENCY_REVIEW_ENABLED=true`. O gitleaks permanece ativo sem custo adicional, mas é pulado em PRs do Dependabot por limitação do token; roda no `main` e no agendamento semanal. Auditoria automatizada de dependências (`pnpm audit`, `pip-audit`) e Trivy entram junto com o pipeline de deploy.

## 3. Deploy

- Web: projeto Vercel `psique-ai` com Root Directory `apps/web`; preview por PR; produção em `main`. Não conectar a raiz do monorepo. O projeto legado da raiz foi removido em 05/12/2026.
- Vercel: manter apenas os projetos `psique-ai` (web) e `api`.
- Vercel: o e-mail do autor do commit precisa estar associado à conta GitHub. Usar o endereço noreply `ID+usuario@users.noreply.github.com`.
- Vercel: Node.js `24.x` via `engines.node` no root e em `apps/web`, alinhado ao CI.
- API: imagem Docker; deploy em Render/Fly/VPS; migrations antes do tráfego.
- Banco: Supabase com backups e RLS.
- Storage: buckets privados.

## 4. Migrations

- Alembic expand/contract.
- Backup antes de migration destrutiva.
- Teste de upgrade/downgrade em banco isolado.
- Rollback por imagem anterior ou PITR quando necessário.

## 5. Observabilidade

- Logs estruturados com request ID.
- Sentry para erros web/API.
- Métricas de latência, erro, tokens e custo.
- Alertas para falha de login, erro 5xx, custo de IA e entrega.
- Sem PHI em logs ou traces.

## 6. Segredos

- GitHub Environments com revisores em produção.
- OIDC quando possível.
- Nenhum segredo em `NEXT_PUBLIC_*`.
- Rotação documentada.

## 7. Custos iniciais

| Serviço | Plano | Custo |
|---|---|---|
| GitHub | Free | 0 |
| Vercel | Hobby (protótipo) | 0 |
| Supabase | Free (protótipo) | 0 |
| Sonar | Free ≤50k LOC | 0 |
| Sentry | Free | 0 |
| Backend | Render/Fly pequeno | ~US$ 7–25/mês |
| IA | Sandbox | variável |

Produção exige Vercel Pro e Supabase Pro antes de dados reais.

## 8. Estado atual

- Repositório local criado; remoto ainda não configurado.
- CI ainda não conectado ao GitHub.
- Nenhum serviço externo contratado.
- Build e testes locais funcionando.
