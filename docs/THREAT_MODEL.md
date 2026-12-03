# Modelo de Ameaças

## 1. Ativos

- Dados de pacientes e documentos clínicos.
- Credenciais e tokens.
- Resultados de instrumentos e interpretações.
- Assinaturas e recibos de entrega.
- Trilha de auditoria.
- Chaves de IA, pagamento e storage.

## 2. Fronteiras de confiança

```mermaid
flowchart LR
  U["Usuário"] --> W["Next.js"]
  W --> A["FastAPI"]
  A --> DB[("PostgreSQL")]
  A --> ST[("Storage")]
  A --> AI["Provedor LLM"]
  A --> SIG["Assinatura"]
  A --> PAY["Pagamento"]
```

## 3. Ameaças e mitigações

| Ameaça | STRIDE | Impacto | Mitigação |
|---|---|---|---|
| Acesso a outro tenant | Elevation | Crítico | RLS + autorização + testes |
| IDOR em documento/paciente | Elevation | Crítico | Checagem objeto a objeto |
| Roubo de token | Spoofing | Alto | JWT curto, rotação, MFA, revogação |
| Prompt injection | Tampering | Alto | Sem ferramentas, delimitadores, schema |
| Exfiltração via IA | Information disclosure | Alto | Pseudonimização, DPA, logs sem PHI |
| Upload malicioso | Tampering | Médio | MIME real, limite, antivírus, bucket privado |
| Webhook forjado | Spoofing | Médio | Assinatura + idempotência |
| Acesso interno indevido | Elevation | Alto | Menor privilégio, break-glass auditado |
| Vazamento de backup | Information disclosure | Alto | Criptografia, acesso restrito |
| Segredo commitado | Information disclosure | Alto | Gitleaks, secret scanning |
| Cadeia de suprimentos | Tampering | Médio | Lockfile, Dependabot, dependency review e CodeQL (quando habilitados) |
| Negação de serviço | DoS | Médio | Rate limit, quotas, timeout |
| Assinatura inválida | Repudiation | Alto | Hash, timestamp, auditoria, provider |
| Entrega indevida | Information disclosure | Crítico | Aprovação + assinatura + autorização |

## 4. Riscos residuais

- Provedor de IA pode reter dados conforme contrato.
- Usuário pode compartilhar link de entrega.
- Dispositivo comprometido do profissional.
- Erro humano na escolha do destinatário.

Mitigações: TTL curto, confirmação de destinatário, auditoria, educação e detecção de anomalias.

## 5. Revisão

- A cada sprint que altere auth, dados, IA ou entrega.
- Antes de piloto com dados reais.
- Após incidente.
- Registro em `PROGRESS.md` e ADR quando necessário.
