# Psique AI

Plataforma de documentacao psicologica assistida por IA para profissionais e clinicas no Brasil.

O produto organiza casos, instrumentos, resultados corrigidos e interpretacoes clinicas para produzir documentos como laudos, relatorios, pareceres, atestados e declaracoes. A IA atua como copiloto de escrita e organizacao; o profissional continua sendo o autor, revisor, assinador e responsavel pelo documento.

> **Status:** Sprint 0 (fundacao). Nao usar com dados reais de pacientes.

## Principios

- A IA nao diagnostica, nao classifica, nao assina e nao entrega documentos.
- Nenhum resultado, sintoma ou referencia clinica pode ser inventado pela IA.
- Toda sugestao de IA precisa de evidencia ou deve ser marcada como sem evidencia.
- O documento final e gerado por motor deterministico de templates (DOCX/PDF).
- Dados de pacientes sao sensiveis: aplicar LGPD, sigilo profissional e minimizacao desde o inicio.

## Stack

| Camada | Tecnologia |
|---|---|
| Web | Next.js (App Router), React, TypeScript strict, Tailwind, shadcn/ui, Storybook |
| API | FastAPI, Pydantic, SQLAlchemy, Alembic, Python 3.12 |
| Banco | PostgreSQL (Supabase), RLS, pgvector no futuro |
| Auth/Storage | Supabase Auth e Storage privado |
| Documentos | docxtpl, WeasyPrint |
| Testes | Vitest, RTL, MSW, Playwright, Pytest, HTTPX |
| Qualidade | ESLint, Prettier, Ruff, Mypy, SonarQube Cloud |
| Deploy | Vercel (web) + backend Docker separado |

## Estrutura

```text
psique-ai/
  apps/
    web/          # Next.js
    api/          # FastAPI
  docs/           # PRD, SRS, arquitetura, seguranca, ADRs
  .github/        # CI, templates de PR e issue
  .opencode/      # agentes Architect, Developer e Reviewer
  AGENTS.md
```

## Pre-requisitos

- Node.js 24 (`.nvmrc`)
- pnpm 12 via corepack
- Python 3.12 e uv
- Docker (opcional, para PostgreSQL local)
- Conta Supabase (staging) para fluxos de autenticacao

## Setup

```powershell
corepack enable
corepack prepare pnpm@latest --activate
pnpm install

# Se `corepack enable` falhar por permissao no Windows:
# npm install -g pnpm@12.26.0 --allow-scripts=pnpm

# API
cd apps/api
uv sync
uv run uvicorn app.main:app --reload --port 8000
```

```powershell
# Web
pnpm dev:web
```

Variaveis de ambiente: copie `.env.example` para `.env` em cada app. Nunca commite `.env`.

## Scripts

| Comando | Descricao |
|---|---|
| `pnpm dev:web` | Sobe o frontend |
| `pnpm build:web` | Build de producao |
| `pnpm lint:web` | ESLint |
| `pnpm typecheck:web` | TypeScript |
| `pnpm test:web` | Vitest |
| `pnpm storybook:web` | Storybook em `localhost:6006` |
| `pnpm format` | Prettier |
| `uv run pytest` | Testes da API |
| `uv run ruff check .` | Lint da API |
| `uv run mypy app` | Tipagem da API |

## Seguranca e LGPD

- Nunca usar dados reais de pacientes em desenvolvimento, testes, previews ou chamadas de IA.
- Nunca expor `SUPABASE_SERVICE_ROLE_KEY` no frontend.
- Seguir `docs/SECURITY.md`, `docs/THREAT_MODEL.md` e `docs/CLINICAL_RULES.md`.
- Assinatura no MVP e eletronica simples com hash e auditoria; nao e assinatura qualificada ICP-Brasil.
- Em caso de duvida clinica, legal ou de seguranca, pare e peca revisao humana.

## Documentacao

- [PRD](docs/PRD.md)
- [SRS](docs/SRS.md)
- [Arquitetura](docs/ARCHITECTURE.md)
- [Banco de dados](docs/DATABASE.md)
- [API](docs/API.md)
- [Pipeline de IA](docs/AI_PIPELINE.md)
- [Regras clinicas](docs/CLINICAL_RULES.md)
- [Validacao clinica](docs/CLINICAL_VALIDATION.md)
- [Seguranca](docs/SECURITY.md)
- [Modelo de ameacas](docs/THREAT_MODEL.md)
- [Design system](docs/DESIGN_SYSTEM.md)
- [Testes](docs/TESTING.md)
- [DevOps](docs/DEVOPS.md)
- [Roadmap](docs/ROADMAP.md)
- [Backlog](docs/BACKLOG.md)
- [Progresso](docs/PROGRESS.md)

## Licenca

Projeto proprietario. Todos os direitos reservados.
