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

## 3. Endpoints planejados

### Identidade e tenant
- `GET /me`
- `GET /organizations`
- `POST /organizations`
- `POST /organizations/{id}/invites`
- `GET /organizations/{id}/members`

### Clínico
- `GET/POST /patients`
- `GET/PATCH /patients/{id}`
- `POST /patients/{id}/consents`
- `GET/POST /cases`
- `GET/PATCH /cases/{id}`
- `GET/POST /cases/{id}/assessments`
- `POST /assessments/{id}/results`
- `POST /assessments/{id}/interpretations`

### Documentos
- `GET /document-templates`
- `POST /documents`
- `GET /documents/{id}`
- `POST /documents/{id}/versions`
- `GET /documents/{id}/versions/{version}`
- `POST /documents/{id}/approve`
- `POST /documents/{id}/export?format=pdf|docx`
- `POST /documents/{id}/sign`
- `POST /documents/{id}/deliveries`

### IA
- `POST /ai/suggestions`
- `GET /ai/runs/{id}`
- `POST /ai/suggestions/{id}/decision`

### Comercial
- `GET /billing/subscription`
- `POST /billing/checkout`
- `POST /billing/webhooks/{provider}`

### Auditoria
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

Sprint 0 implementa apenas `GET /`, `GET /health` e `GET /api/v1/health`. Os demais endpoints serão adicionados por fatia vertical, com contrato e testes antes da UI.
