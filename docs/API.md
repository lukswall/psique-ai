# API

## 1. Convenções

- Base: `/api/v1`.
- Formato: JSON UTF-8.
- IDs: UUID.
- Datas: ISO 8601 com timezone.
- Autenticação: `Authorization: Bearer <jwt>`.
- Erros: `{ "error": { "code", "message", "details", "request_id" } }`.
- Paginação: `?cursor=&limit=` com `next_cursor`.
- Idempotência: header `Idempotency-Key` em assinatura, entrega e webhooks.
- OpenAPI em `/docs` (desenvolvimento) e `/openapi.json`.

## 2. Códigos de erro

| HTTP | Código | Uso |
|---|---|---|
| 400 | `invalid_request` | Validação de entrada |
| 401 | `unauthenticated` | Token ausente/inválido |
| 403 | `forbidden` | Sem permissão ou tenant |
| 404 | `not_found` | Recurso inexistente no tenant |
| 409 | `conflict` | Estado incompatível |
| 422 | `validation_error` | Schema inválido |
| 429 | `rate_limited` | Limite excedido |
| 500 | `internal_error` | Falha inesperada |

## 3. Endpoints

### Identidade e tenant (Sprint 1, implementados)

| Método | Rota | Quem | Descrição |
|---|---|---|---|
| GET | `/me` | autenticado | Perfil, memberships, convites pendentes e `needs_onboarding` |
| PATCH | `/me` | autenticado | Atualiza nome e CRP do próprio usuário |
| POST | `/organizations` | autenticado sem organização | Cria a organização e torna o usuário `owner` |
| GET | `/organizations/{id}` | membro | Lê a organização |
| PATCH | `/organizations/{id}` | admin/owner | Atualiza o nome |
| GET | `/organizations/{id}/members` | membro | Lista membros ativos/suspensos |
| PATCH | `/organizations/{id}/members/{user_id}` | admin/owner | Altera papel (`admin`/`psychologist`) |
| DELETE | `/organizations/{id}/members/{user_id}` | admin/owner | Remove membro (owner protegido) |
| GET | `/organizations/{id}/invites` | admin/owner | Lista convites pendentes |
| POST | `/organizations/{id}/invites` | admin/owner | Cria convite e retorna link em ambientes não produtivos |
| DELETE | `/organizations/{id}/invites/{invite_id}` | admin/owner | Revoga convite pendente |
| POST | `/invites/{invite_id}/accept` | autenticado com e-mail do convite | Aceita o convite e cria a membership |

#### Criar organização

```json
{
  "name": "Clínica Aurora",
  "crp_number": "12345",
  "crp_uf": "SP"
}
```

O CRP é obrigatório e atualiza o perfil do usuário na mesma transação. A organização recebe um `slug` único.

#### Criar convite

```json
{
  "email": "bia@example.com",
  "role": "psychologist"
}
```

Resposta em desenvolvimento/staging:

```json
{
  "id": "uuid",
  "email": "bia@example.com",
  "role": "psychologist",
  "expires_at": "2026-12-10T12:00:00Z",
  "created_at": "2026-12-03T12:00:00Z",
  "invite_url": "https://...",
  "email_sent": false,
  "existing_user": false
}
```

Em produção, `invite_url` é `null`. O envio de e-mail próprio ainda não está configurado; o convite também aparece no app do convidado.

### Clínico (Sprint 2, implementado)

| Método | Rota | Descrição |
|---|---|---|
| GET | `/organizations/{id}/patients?query=&limit=` | Lista pacientes ativos; busca por nome |
| POST | `/organizations/{id}/patients` | Cria paciente mínimo |
| GET | `/organizations/{id}/patients/{patient_id}` | Detalhe com consentimento ativo |
| PATCH | `/organizations/{id}/patients/{patient_id}` | Atualiza dados do paciente |
| POST | `/organizations/{id}/patients/{patient_id}/consents` | Registra consentimento `document_generation` |
| POST | `/organizations/{id}/patients/{patient_id}/consents/{consent_id}/revoke` | Revoga consentimento |
| GET | `/organizations/{id}/cases?patient_id=&limit=` | Lista casos |
| POST | `/organizations/{id}/cases` | Abre caso para paciente |
| GET | `/organizations/{id}/cases/{case_id}` | Detalhe do caso |
| PATCH | `/organizations/{id}/cases/{case_id}` | Atualiza título |
| POST | `/organizations/{id}/cases/{case_id}/close` | Fecha caso |
| POST | `/organizations/{id}/cases/{case_id}/reopen` | Reabre caso com auditoria |

#### Criar paciente

```json
{
  "full_name": "Paciente Sintético Alfa",
  "birth_date": "1990-01-01",
  "email": "paciente@example.com",
  "phone": null
}
```

O e-mail é opcional e usado apenas para contato administrativo. Nenhum documento é enviado por e-mail nesta etapa.

#### Registrar consentimento

```json
{
  "version": "2026-12-05"
}
```

Criar ou exportar documento exige consentimento ativo do tipo `document_generation`. A revogação preserva o histórico e passa a bloquear novas criações e exportações.

### Documentos (Sprint 2, fatia fina implementada)

| Método | Rota | Descrição |
|---|---|---|
| GET | `/organizations/{id}/document-templates` | Lista templates ativos (sistema + organização) |
| POST | `/organizations/{id}/documents` | Cria rascunho e versão 1 imutável |
| GET | `/organizations/{id}/documents?case_id=&limit=` | Lista documentos do caso |
| GET | `/organizations/{id}/documents/{document_id}` | Documento com versão atual |
| PATCH | `/organizations/{id}/documents/{document_id}` | Atualiza conteúdo e cria nova versão |
| POST | `/organizations/{id}/documents/{document_id}/export?format=docx\|pdf` | Gera e transmite o arquivo |

- O template demonstrativo `laudo_neuropsicologico_adulto_v1` é semeado pela migration `0007`.
- O conteúdo é um snapshot JSONB por versão; versões não são editadas nem apagadas.
- DOCX é gerado com `docxtpl`; PDF com WeasyPrint quando as bibliotecas de sistema estão disponíveis. Sem Pango, a API responde `503 pdf_unavailable` e o DOCX continua funcionando.
- Exportação exige CRP preenchido, consentimento ativo, caso aberto e template ativo.
- `Content-Disposition: attachment`, `Cache-Control: no-store` e nome `laudo-{8 primeiros caracteres do id}.docx|pdf`, sem nome do paciente.
- Aprovação, assinatura, entrega e armazenamento de arquivos não existem nesta fatia.

### Instrumentos e resultados (planejado)

- `GET/POST /cases/{id}/assessments`
- `POST /assessments/{id}/results`
- `POST /assessments/{id}/interpretations`

### IA (planejado)
- `POST /ai/suggestions`
- `GET /ai/runs/{id}`
- `POST /ai/suggestions/{id}/decision`

### Comercial (planejado)
- `GET /billing/subscription`
- `POST /billing/checkout`
- `POST /billing/webhooks/{provider}`

### Auditoria (planejado)
- `GET /audit-events?resource_type=&resource_id=`

## 4. Exemplo de erro

```json
{
  "error": {
    "code": "forbidden",
    "message": "Acesso negado a este recurso.",
    "details": null,
    "request_id": "9f2c..."
  }
}
```

## 5. Regras

- Todo endpoint valida tenant e permissão.
- Listagens nunca retornam dados de outra organização.
- Campos clínicos não aparecem em logs.
- Uploads usam URL assinada e curta.
- Webhooks verificam assinatura e idempotência.
- Mudanças incompatíveis exigem nova versão (`/v2`).

## 6. Estado atual

Sprint 1 implementa `GET /`, `GET /health`, `GET /api/v1/health` e os endpoints de identidade e tenancy. Sprint 2 adiciona pacientes, consentimentos, casos e a fatia fina de documentos (rascunho versionado + exportação DOCX/PDF). Os demais módulos entram nas próximas sprints, por fatia vertical, com contrato e testes antes da UI.

### Erros específicos do Sprint 2

- `403 crp_required` ao criar/exportar documento sem CRP no perfil.
- `409 consent_required` ao criar/exportar sem consentimento ativo.
- `409 case_closed` ao criar/exportar com caso fechado.
- `409 template_unavailable` quando o template não está ativo.
- `503 pdf_unavailable` quando o PDF não pode ser renderizado no ambiente.

### Autenticação no frontend

- O navegador usa `@supabase/ssr` com a chave publishable.
- O `proxy.ts` renova a sessão e protege `/app` e `/onboarding`.
- O access token é enviado como `Authorization: Bearer` para a API.
- A API valida o JWT via JWKS (`ES256`/`RS256`), issuer e audience.
- `service_role` nunca é exposta ao navegador.

### Erros de autorização

- Sem token: `401 unauthenticated`.
- Usuário autenticado sem vínculo com o tenant: `404 not_found` (não revela existência).
- Papel insuficiente: `403 forbidden`.
- Convite de outro e-mail: `403 forbidden`.
- Convite aceito, revogado ou expirado: `409 conflict`.
