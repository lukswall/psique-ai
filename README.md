# Psique AI

Plataforma de documentação psicológica assistida por IA para profissionais e clínicas no Brasil.

O produto organiza casos, instrumentos, resultados corrigidos e interpretações clínicas para produzir documentos como laudos, relatórios, pareceres, atestados e declarações. A IA atua como copiloto de escrita e organização; o profissional continua sendo o autor, revisor, assinador e responsável pelo documento.

> **Status:** Sprint 1 (identidade e tenancy) implementado e em revisão. Não usar com dados reais de pacientes.

## Princípios

- A IA não diagnostica, não classifica, não assina e não entrega documentos.
- Nenhum resultado, sintoma ou referência clínica pode ser inventado pela IA.
- Toda sugestão de IA precisa de evidência ou deve ser marcada como sem evidência.
- O documento final é gerado por motor determinístico de templates (DOCX/PDF).
- Dados de pacientes são sensíveis: aplicar LGPD, sigilo profissional e minimização desde o início.

## O que já funciona (Sprint 1)

- Cadastro, login, recuperação e redefinição de senha via Supabase Auth.
- Callback de autenticação para `code`, `token_hash` e links com tokens no hash.
- Onboarding com nome da organização, CRP e UF; o CRP é obrigatório.
- Criação da organização e vínculo do criador como `owner`.
- Convites por e-mail com papéis `admin` e `psychologist`, expiração de 7 dias e revogação.
- Aceite de convite no app, com validação do e-mail do convidado.
- Gestão de membros: troca de papel e remoção, com proteção do `owner`.
- Seletor de organização ativa quando o usuário participa de mais de uma.
- RLS por tenant no PostgreSQL, validada com usuários sintéticos.
- Auditoria de criação de organização, convites, papéis e remoções.
- Telas com estados de carregamento, erro, vazio e sucesso em português.

## Arquitetura

Monólito modular com dois deployáveis:

- `apps/web`: Next.js App Router na Vercel.
- `apps/api`: FastAPI em container separado.

PostgreSQL, Auth e Storage no Supabase. O frontend não acessa o banco diretamente e não possui credenciais privilegiadas. A API valida o JWT via JWKS e aplica RLS por transação (`SET LOCAL ROLE authenticated` + `request.jwt.claims`).

## Stack

| Camada | Tecnologia |
|---|---|
| Web | Next.js 16 (App Router), React 19, TypeScript strict, Tailwind, shadcn/ui, Storybook |
| API | FastAPI, Pydantic, SQLAlchemy, Alembic, Python 3.12 |
| Banco | PostgreSQL (Supabase), RLS, pgvector no futuro |
| Auth/Storage | Supabase Auth e Storage privado |
| Documentos | docxtpl, WeasyPrint |
| Testes | Vitest, RTL, vitest-axe, Pytest, HTTPX |
| Qualidade | ESLint, Prettier, Ruff, Mypy, SonarQube Cloud |
| Deploy | Vercel (web) + backend Docker separado |

## Estrutura

```text
psique-ai/
  apps/
    web/          # Next.js
    api/          # FastAPI
  docs/           # PRD, SRS, arquitetura, seguranca, sprints
  .github/        # CI, templates de PR e issue
  .opencode/      # agentes Architect, Developer e Reviewer
  AGENTS.md
```

## Pré-requisitos

- Node.js 24 (`.nvmrc`)
- pnpm 12 via corepack
- Python 3.12 e uv
- Docker (opcional, para PostgreSQL local)
- Conta Supabase (staging) para fluxos de autenticação

## Setup

```powershell
corepack enable
corepack prepare pnpm@latest --activate
pnpm install

# Se `corepack enable` falhar por permissão no Windows:
# npm install -g pnpm@12.26.0 --allow-scripts=pnpm
```

```powershell
# API
cd apps/api
uv sync
uv run alembic upgrade head
uv run uvicorn app.main:app --reload --port 8000
```

```powershell
# Web (na raiz)
pnpm dev:web
```

### Variáveis de ambiente

Copie `.env.example` para `.env` em cada app. Nunca commite `.env`.

**Web** (`apps/web/.env.local`):

| Variável | Descrição |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | URL do projeto Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Chave publishable/anon do Supabase |
| `NEXT_PUBLIC_API_URL` | URL da API (padrão `http://localhost:8000`) |

**API** (`apps/api/.env`):

| Variável | Descrição |
|---|---|
| `ENVIRONMENT` | `development`, `test` ou `production` |
| `DATABASE_URL` | Conexão PostgreSQL (`postgresql+psycopg://...`) |
| `CORS_ORIGINS` | Origens permitidas |
| `LOG_LEVEL` | Nível de log |
| `SUPABASE_URL` | URL do projeto Supabase (issuer/JWKS) |
| `SUPABASE_JWT_AUD` | Audience do JWT (`authenticated`) |
| `SUPABASE_SERVICE_ROLE_KEY` | Somente backend; nunca expor no navegador |
| `FRONTEND_URL` | URL do frontend para links de convite |

## Comandos

| Comando | Descrição |
|---|---|
| `pnpm dev:web` | Sobe o frontend em `localhost:3000` |
| `pnpm build:web` | Build de produção |
| `pnpm lint:web` | ESLint |
| `pnpm typecheck:web` | TypeScript |
| `pnpm test:web` | Vitest |
| `pnpm storybook:web` | Storybook em `localhost:6006` |
| `pnpm format` | Prettier |
| `uv run pytest` | Testes da API |
| `uv run ruff check .` | Lint da API |
| `uv run mypy app` | Tipagem da API |

## Testes

- Frontend: 97 testes, 98,66% de statements/lines e 95,26% de branches.
- Backend: 102 testes, 97,41% de cobertura.
- Cobertura mínima: 80% no código novo e 90% nas regras críticas.
- Testes de RLS cobrem isolamento entre organizações, convites e auditoria.
- Use apenas dados sintéticos. `email-validator` rejeita domínios `.test`; prefira `@example.com`.

## Segurança e LGPD

- Nunca usar dados reais de pacientes em desenvolvimento, testes, previews ou chamadas de IA.
- Nunca expor `SUPABASE_SERVICE_ROLE_KEY` no frontend, em logs ou em commits.
- Seguir `docs/SECURITY.md`, `docs/THREAT_MODEL.md` e `docs/CLINICAL_RULES.md`.
- Assinatura no MVP é eletrônica simples com hash e auditoria; não é assinatura qualificada ICP-Brasil.
- Em caso de dúvida clínica, legal ou de segurança, pare e peça revisão humana.

## Documentação

- [PRD](docs/PRD.md)
- [SRS](docs/SRS.md)
- [Arquitetura](docs/ARCHITECTURE.md)
- [Banco de dados](docs/DATABASE.md)
- [API](docs/API.md)
- [Sprint 1](docs/SPRINT_1.md)
- [Pipeline de IA](docs/AI_PIPELINE.md)
- [Regras clínicas](docs/CLINICAL_RULES.md)
- [Validação clínica](docs/CLINICAL_VALIDATION.md)
- [Segurança](docs/SECURITY.md)
- [Modelo de ameaças](docs/THREAT_MODEL.md)
- [Design system](docs/DESIGN_SYSTEM.md)
- [Testes](docs/TESTING.md)
- [DevOps](docs/DEVOPS.md)
- [Roadmap](docs/ROADMAP.md)
- [Backlog](docs/BACKLOG.md)
- [Progresso](docs/PROGRESS.md)

## Licença

Projeto proprietário. Todos os direitos reservados.
