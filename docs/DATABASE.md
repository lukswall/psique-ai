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

## 2. Modelo inicial (Sprint 0)

| Tabela | Campos principais |
|---|---|
| `organizations` | `id`, `name`, `slug`, `status`, `created_at` |
| `users` | `id` (mesmo ID do Supabase Auth), `email`, `full_name`, `status` |
| `memberships` | `organization_id`, `user_id`, `role`, `status` |
| `audit_events` | `organization_id`, `actor_id`, `action`, `resource_type`, `resource_id`, `metadata`, `ip_address`, `user_agent` |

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

Baseline atual: `0002_enable_rls` habilita RLS em `organizations`, `users`, `memberships` e `audit_events` sem policies. Isso nega todo acesso de `anon` e `authenticated` via PostgREST. O backend usa a role proprietária e não é afetado. As policies por tenant entram no Sprint 1.

Política base:

```sql
create policy tenant_isolation on <table>
  using (
    organization_id in (
      select organization_id from memberships
      where user_id = auth.uid() and status = 'active'
    )
  );
```

O backend usa papel autenticado e define claims por transação. `service_role` é reservado a tarefas administrativas explícitas e auditadas.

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
