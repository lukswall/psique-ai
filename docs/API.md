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

### Clínico (planejado)
- `GET/POST /patients`
- `GET/PATCH /patients/{id}`
- `POST /patients/{id}/consents`
- `GET/POST /cases`
- `GET/PATCH /cases/{id}`
- `GET/POST /cases/{id}/assessments`
- `POST /assessments/{id}/results`
- `POST /assessments/{id}/interpretations`

### Documentos (planejado)
- `GET /document-templates`
- `POST /documents`
- `GET /documents/{id}`
- `POST /documents/{id}/versions`
- `GET /documents/{id}/versions/{version}`
- `POST /documents/{id}/approve`
- `POST /documents/{id}/export?format=pdf|docx`
- `POST /documents/{id}/sign`
- `POST /documents/{id}/deliveries`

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

Sprint 1 implementa `GET /`, `GET /health`, `GET /api/v1/health` e os endpoints de identidade e tenancy listados acima. Os demais módulos entram nas próximas sprints, por fatia vertical, com contrato e testes antes da UI.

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
