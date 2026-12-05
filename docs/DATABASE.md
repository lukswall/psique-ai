# Banco de Dados

## 1. Princípios

- PostgreSQL 15+ (Supabase).
- UUID como chave primária.
- `timestamptz` em UTC.
- `organization_id` em todas as tabelas de tenant.
- RLS habilitada e testada.
- Versões de documento imutáveis.
- Auditoria append-only.
- Exclusão lógica para conteúdo clínico; física apenas sem obrigação de guarda.

## 2. Modelo atual (Sprints 1 e 2)

| Tabela | Campos principais |
|---|---|
| `organizations` | `id`, `name`, `slug`, `status`, `created_at` |
| `users` | `id` (mesmo ID do Supabase Auth), `email`, `full_name`, `crp_number`, `crp_uf`, `status` |
| `memberships` | `organization_id`, `user_id`, `role`, `status` |
| `invites` | `organization_id`, `email`, `role`, `expires_at`, `accepted_at`, `revoked_at`, `created_by` |
| `audit_events` | `organization_id`, `actor_id`, `action`, `resource_type`, `resource_id`, `metadata`, `ip_address`, `user_agent` |
| `patients` | `organization_id`, `full_name`, `birth_date`, `email`, `phone`, `status`, `created_by` |
| `consents` | `organization_id`, `patient_id`, `type`, `version`, `granted_at`, `granted_by`, `revoked_at` |
| `cases` | `organization_id`, `patient_id`, `title`, `status`, `opened_at`, `closed_at`, `created_by` |
| `document_templates` | `organization_id` (nulo para sistema), `code`, `name`, `document_type`, `version`, `template_file`, `status`, `is_system` |
| `documents` | `organization_id`, `case_id`, `template_id`, `template_version`, `document_type`, `title`, `status`, `current_version_no`, `created_by` |
| `document_versions` | `document_id`, `version_no`, `content` (jsonb), `content_hash` (SHA-256), `created_by` |

Regras do Sprint 1:

- `users.crp_number` aceita 4–6 dígitos; `users.crp_uf` aceita apenas UF válida.
- `users.email` tem índice único em `lower(email)`.
- `memberships.role` aceita `owner`, `admin` e `psychologist`.
- `memberships.status` aceita `active`, `suspended` e `removed`.
- Índice único parcial garante um único `owner` ativo por organização.
- `invites.role` aceita apenas `admin` e `psychologist`.
- Um único convite pendente por `(organization_id, lower(email))`.
- Convites expiram em 7 dias e podem ser revogados antes do aceite.

Regras do Sprint 2:

- `patients.birth_date` não pode estar no futuro (validação de aplicação).
- Um único consentimento ativo por `(patient_id, type)` via índice parcial.
- `consents` são revogados com `revoked_at`, sem apagar histórico.
- `cases.closed_at` é preenchido se e somente se `status = 'closed'`.
- `document_templates (code, version)` é único; o template de sistema não tem `organization_id`.
- `document_versions (document_id, version_no)` é único e `content_hash` guarda o SHA-256 do JSON canônico.
- `documents.template_version` fica pinado no momento da criação.
- `document_versions` não tem policy de UPDATE/DELETE para `authenticated`: versões são imutáveis.
- Nenhuma tabela usa `ON DELETE CASCADE` para conteúdo clínico nesta etapa.

## 3. Modelo alvo do MVP

| Grupo | Tabelas |
|---|---|
| Clínico | `patients`, `consents`, `cases` |
| Instrumentos | `instruments`, `instrument_versions` |
| Avaliação | `assessments`, `assessment_results`, `interpretations` |
| Documentos | `document_templates`, `documents`, `document_versions`, `evidence_links` |
| IA | `ai_runs`, `ai_suggestions` |
| Assinatura | `signatures` |
| Entrega | `deliveries` |
| Comercial | `subscriptions`, `usage_counters` |
| Arquivos | `files` |
| Jobs | `outbox_jobs` |

```mermaid
erDiagram
  ORGANIZATIONS ||--o{ MEMBERSHIPS : has
  USERS ||--o{ MEMBERSHIPS : joins
  ORGANIZATIONS ||--o{ PATIENTS : owns
  PATIENTS ||--o{ CASES : has
  CASES ||--o{ ASSESSMENTS : contains
  ASSESSMENTS ||--o{ ASSESSMENT_RESULTS : yields
  CASES ||--o{ DOCUMENTS : produces
  DOCUMENTS ||--o{ DOCUMENT_VERSIONS : versions
  DOCUMENT_VERSIONS ||--o| SIGNATURES : signed_by
  DOCUMENTS ||--o{ AI_RUNS : assisted_by
  ORGANIZATIONS ||--o{ AUDIT_EVENTS : logs
  ORGANIZATIONS ||--o| SUBSCRIPTIONS : bills
```

## 4. Regras

- `memberships (organization_id, user_id)` único.
- `document_versions (document_id, version_no)` único.
- `signatures.document_version_id` obrigatório.
- `deliveries` só para documento aprovado e assinado.
- FKs com `RESTRICT` por padrão; `CASCADE` apenas em rascunhos.
- Índices em `organization_id`, `case_id`, `status`, `created_at`.

## 5. RLS

A migration `0004_rls_policies` cria funções `security definer` no schema `app`:

- `app.current_email()`
- `app.is_org_member(org uuid)`
- `app.is_org_admin(org uuid)`
- `app.shares_org_with(user_id uuid)`
- `app.create_organization(name, slug, crp_number, crp_uf)`
- `app.accept_invite(invite_id uuid)`

A migration `0006_invite_discovery` adiciona `app.has_pending_invite(org uuid)` e a visibilidade do próprio evento de auditoria.

| Tabela | SELECT | INSERT | UPDATE | DELETE |
|---|---|---|---|---|
| `organizations` | membro ou convidado pendente | via `app.create_organization` | admin | — |
| `users` | próprio + membros de organizações em comum | próprio (`id = auth.uid()`) | próprio (nome/CRP) | — |
| `memberships` | membro da organização | admin | admin, com owner protegido | admin, com owner protegido |
| `invites` | admin ou e-mail do convidado | admin | admin | admin |
| `audit_events` | admin da organização ou próprio ator | ator = `auth.uid()` | — | — |
| `patients` | membro da organização | membro da organização | membro da organização | — |
| `consents` | membro da organização | membro da organização | membro da organização (revogar) | — |
| `cases` | membro da organização | membro da organização | membro da organização | — |
| `document_templates` | membro da organização ou template de sistema | — | — | — |
| `documents` | membro da organização | membro da organização | membro da organização | — |
| `document_versions` | membro da organização via documento | membro da organização via documento | — | — |

- `audit_events` é append-only para `authenticated`.
- Trigger impede remover ou rebaixar o `owner` e promovê-lo por update.
- `GRANT` explícito de tabelas, sequências e funções para `authenticated`.
- `anon` não recebe acesso.

O backend mantém a conexão administrativa para migrations, mas cada requisição autenticada executa:

```sql
set local role authenticated;
select set_config('request.jwt.claims', :claims, true);
```

Assim, as policies são aplicadas mesmo com a role `postgres` tendo `bypassrls=true`. `service_role` é reservado a tarefas administrativas explícitas e auditadas.

## 6. Retenção

- Documento assinado/entregue: legal hold.
- Paciente/caso sem documento assinado: exclusão ou anonimização conforme política.
- Auditoria: retenção mínima definida com jurídico.
- Backups: política separada, com restore testado.

## 7. Migrations

- Alembic, estratégia expand/contract.
- Nunca destrutiva sem backup e aprovação.
- Teste de upgrade e downgrade em banco isolado.
- Seed apenas com dados sintéticos.

Cadeia atual:

| Revisão | Conteúdo |
|---|---|
| `0001_initial` | organizations, users, memberships, audit_events |
| `0002_enable_rls` | RLS deny-all nas tabelas iniciais |
| `0003_identity_tenancy` | CRP, invites, constraints e índices |
| `0004_rls_policies` | funções, policies, grants e proteção do owner |
| `0005_enable_rls_invites` | habilita RLS em `invites` |
| `0006_invite_discovery` | descoberta de convite e auditoria do próprio ator |
| `0007_patients_cases_documents` | pacientes, consentimentos, casos, templates, documentos, versões, RLS e seed do template demonstrativo |

`alembic upgrade head` foi aplicado no PostgreSQL local de testes e no Supabase staging. A RLS foi validada com usuários sintéticos: membro enxerga a própria organização; usuário de outra organização não enxerga dados; psicólogo não gerencia convites.
