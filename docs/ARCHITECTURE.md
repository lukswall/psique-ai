# Arquitetura

## 1. Visão geral

Monólito modular com dois deployáveis:

- `apps/web`: Next.js App Router na Vercel.
- `apps/api`: FastAPI em container separado.

PostgreSQL, Auth e Storage no Supabase. O frontend não acessa banco diretamente e não possui credenciais privilegiadas.

```mermaid
flowchart TB
  B["Navegador"] --> W["Next.js / Vercel"]
  W -->|"HTTPS + JWT"| A["FastAPI"]
  W --> AU["Supabase Auth"]
  A --> PG[("PostgreSQL + RLS")]
  A --> ST[("Storage privado")]
  A --> DOC["Document Engine"]
  A --> AI["AI Gateway"]
  A --> SIG["Signature Provider"]
  A --> PAY["Payment Gateway"]
  A --> WK["Worker / Outbox"]
```

## 2. Módulos

| Módulo | Responsabilidade |
|---|---|
| `identity` | Usuários, sessão, JWT, MFA |
| `tenancy` | Organizações, memberships, papéis |
| `patients` | Pacientes, responsáveis, consentimentos |
| `cases` | Casos clínicos |
| `instruments` | Catálogo e versões |
| `assessments` | Resultados e interpretações |
| `documents` | Templates, versões, exportação |
| `ai` | Gateway, prompts, runs, sugestões |
| `signatures` | Providers e evidências |
| `deliveries` | Autorização, links, recibos |
| `billing` | Planos, limites, webhooks |
| `audit` | Eventos append-only |
| `notifications` | E-mails sem PHI |

Cada módulo usa camadas pragmáticas: `domain`, `application`, `infrastructure`, `api`.

## 3. Fluxos críticos

### Autenticação
Supabase Auth emite JWT. A API valida assinatura via JWKS, resolve `user_id` e `membership`, e aplica autorização. O frontend nunca recebe `service_role`.

### Documento
Caso → avaliação → resultados/interpretação → template → editor → versões → revisão → assinatura → exportação → entrega.

### IA
Contexto mínimo → pseudonimização → prompt versionado → provider → validação de schema → checagem de evidências → sugestão → revisão humana → auditoria.

### Exportação
Snapshot + template pinado → DOCX (`docxtpl`) e PDF (`WeasyPrint`) → hash → storage privado → URL assinada.

## 4. Decisões

- Monólito modular em vez de microserviços.
- FastAPI separado para documentos, jobs e IA.
- RLS + autorização no backend.
- Motor determinístico de documentos.
- Providers abstratos para assinatura, pagamento e IA.
- Outbox + worker em vez de Redis no MVP.

## 5. Limites de confiança

- Navegador: não confiável.
- Next.js: confiável para UI, não para regra clínica.
- API: fronteira de autorização e acesso a dados.
- Supabase: infraestrutura confiável, com RLS como defesa em profundidade.
- Provedores externos: tratados como subprocessadores, com DPA e minimização.

## 6. Estrutura do repositório

```text
apps/web
apps/api
docs
.github
.opencode
```

Sem pastas vazias. `packages/` só quando houver contrato compartilhado real.

## 7. Evolução

- Extrair worker dedicado quando jobs competirem com a API.
- Adicionar Redis apenas com necessidade comprovada.
- Introduzir pgvector para busca semântica após validação clínica.
- Extrair módulos apenas se houver escala ou times independentes.
