# Progresso

## Estado atual

**Sprint 1 e Sprint 2 concluídos e mergeados no `main`.** Identidade, organização, papéis, convites, CRP, RLS e o frontend correspondente seguem estáveis. O Sprint 2 adiciona pacientes, consentimento, casos e uma fatia fina do motor de documentos com laudo demonstrativo DOCX/PDF, mergeado em `967501d` (PR #16).

A suíte do backend está em **127 testes passando + 1 pulado** (PDF no Windows) com **95,01% de cobertura**. A suíte web está em **130 testes passando** com **96,24% statements / 90,97% branches / 96,73% lines**. O build de produção do Next.js compila 19 rotas. O Sprint 1 foi mergeado no `main` em `5bb8df3` (PR #14); o hardening do CI entrou pelo PR #15 (`12a382c`), seguido dos PRs #10, #11 e #13 do Dependabot em 05/12/2026.

## Sprint 2 — concluído

### Objetivo entregue

Fatia vertical fina: cadastrar paciente sintético, registrar consentimento, abrir caso, criar laudo neuropsicológico adulto a partir do template demonstrativo, pré-visualizar, editar com nova versão e baixar DOCX; PDF em ambiente Linux com WeasyPrint. Sem IA, aprovação, assinatura, entrega ou storage.

### Backend

- Modelos `Patient`, `Consent`, `Case`, `DocumentTemplate`, `Document` e `DocumentVersion`.
- Migration `0007_patients_cases_documents` com seis tabelas, constraints, índices, RLS, grants e seed do template `laudo_neuropsicologico_adulto_v1`.
- Serviços e schemas de pacientes, consentimentos, casos e documentos.
- Criação de documento com snapshot JSONB imutável e hash SHA-256 canônico.
- Exportação DOCX via `docxtpl` e PDF via WeasyPrint, com fallback `503 pdf_unavailable` quando Pango não está disponível.
- Validações: CRP, consentimento ativo, caso aberto, template ativo, mesmo tenant, seções obrigatórias e limites de tamanho.
- Auditoria: `patient.created`, `patient.updated`, `consent.granted`, `consent.revoked`, `case.created`, `case.closed`, `case.reopened`, `document.created`, `document.version_created`, `document.exported`, sem conteúdo clínico.
- Rotas: pacientes, consentimentos, casos, templates e documentos em `app/api/v1/routes/`.
- Template DOCX demonstrativo gerado por `scripts/build_demo_template.py`; template HTML espelho para PDF.
- Testes: `test_clinical_services.py`, `test_clinical_routes.py`, `test_document_renderer.py`, atualizações em `test_models.py` e `test_rls.py`.

### Frontend

- `/app/patients`: lista, busca por nome, estado vazio e ação "Novo paciente".
- `/app/patients/new`: cadastro com validação de nome, nascimento e e-mail opcional.
- `/app/patients/[id]`: dados, consentimento (registrar/revogar), casos e abertura de novo caso.
- `/app/cases/[id]`: documentos do caso, ação "Criar laudo" e fechar/reabrir com confirmação.
- `/app/documents/new?case_id=`: formulário do laudo com seções, local, data e template demonstrativo; bloqueio por consentimento/caso/template.
- `/app/documents/[id]`: pré-visualização em React, download DOCX/PDF e edição com nova versão.
- Navegação autenticada ganhou "Pacientes"; "Documentos" permanece como item futuro.
- Estados de erro em PT-BR, `aria-invalid`, `aria-describedby`, confirmação em ações destrutivas e axe nos formulários clínicos.
- Download via `fetch` autenticado com `Content-Disposition` e `Cache-Control: no-store`.

### Testes executados

| Comando | Resultado |
|---|---|
| `uv run ruff check .` | OK |
| `uv run ruff format --check .` | OK |
| `uv run mypy app` | OK — 52 arquivos |
| `uv run pytest --cov=app --cov-fail-under=80` | 127 passando, 1 pulado, 95,01% |
| `alembic upgrade head` local | OK — `0001` → `0007` |
| `alembic upgrade head` Supabase staging | OK — `0006` → `0007`; RLS ativa nas seis tabelas e template semeado |
| `pnpm --filter web lint` | OK |
| `pnpm --filter web typecheck` | OK |
| `pnpm --filter web test:coverage` | 130 testes, 96,24% statements, 90,97% branches |
| `pnpm --filter web build` | OK — 19 rotas |
| `pnpm format:check` | OK |
| CI API no PR #16 | 128 passando no Linux, incluindo o golden test de PDF com WeasyPrint |
| CI Web no PR #16 | 130 passando; gitleaks e Vercel verdes |
| CI API e CI Web no `main` | Verdes após o merge |
| Vercel produção | Deploys de `psique-ai` e `api` concluídos; `/health` da API responde `200` |

### Riscos e bloqueios do Sprint 2

- Template demonstrativo sem validação clínica; exige curadoria de dois profissionais antes de uso real.
- WeasyPrint no Windows requer GTK/Pango; PDF é validado em CI/staging Linux. O DOCX é o artefato local garantido.
- Matriz final de papéis para dados clínicos ainda aguarda revisão humana/jurídica.
- Sem storage, assinatura, aprovação formal ou entrega nesta fatia.

### Próximo passo do Sprint 2

1. Validar o fluxo no navegador em staging com dados sintéticos.
2. Corrigir eventuais achados de uso e acessibilidade.
3. Planejar o Sprint 3 (instrumentos e resultados corrigidos) sem avançar automaticamente.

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
- Fluxo de laudo do Sprint 2 ainda não foi validado manualmente no navegador em staging.
- Formato oficial do CRP e matriz final de acesso a dados clínicos aguardam revisão humana/jurídica.
- Template de laudo demonstrativo sem validação clínica formal.
- Envio de e-mail transacional próprio não configurado; em staging o link do convite é exibido ao admin.
- Sonar, Sentry, IA, assinatura e pagamento não configurados.
- Vercel consolidada em 05/12/2026: `psique-ai` (root `apps/web`) e `api`; projeto legado da raiz removido.
- Deploy de produção do Sprint 1 ainda não foi executado; previews da Vercel estão verdes.

## Próximo passo

1. Validar no navegador em staging o fluxo paciente → consentimento → caso → laudo → download DOCX/PDF, com dados sintéticos.
2. Corrigir eventuais achados de uso e acessibilidade.
3. Planejar o Sprint 3 (instrumentos e resultados corrigidos) sem avançar automaticamente.

## Decisões recentes

- Sprint 2 antecipa uma fatia fina do motor de documentos (laudo DOCX/PDF demonstrativo) para permitir o primeiro teste de criação de laudo.
- Conteúdo de documento é snapshot JSONB imutável por versão, com hash SHA-256 canônico e template/versão pinados.
- Consentimento ativo `document_generation` é obrigatório para criar e exportar; exportação revalida CRP, consentimento e caso aberto.
- DOCX via `docxtpl` é o artefato garantido no Windows; PDF via WeasyPrint é validado em CI/staging Linux.
- Todos os membros ativos podem gerenciar dados clínicos provisoriamente; matriz final pendente.
- Arquivos são gerados sob demanda, transmitidos com `Cache-Control: no-store` e não são armazenados nesta etapa.
- RLS aplicada com `SET LOCAL ROLE authenticated` + claims por transação, validada no staging.
- Convites usam `generateLink` no backend; `service_role` nunca vai ao navegador.
- `owner` único por organização, protegido por trigger; transferência de propriedade fora do Sprint 1.
- CRP provisoriamente validado como 4–6 dígitos + UF; confirmar formato oficial antes de bloquear emissão.
- Frontend usa a primeira membership ativa e permite troca por cookie quando há mais de uma.
- Cobertura web exclui composição server-side e glue de framework; fluxos de cliente, regras e componentes são testados.
- `proxy.ts` substitui `middleware.ts` no Next.js 16.
