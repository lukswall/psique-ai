# ADR 0006 — Abstração de assinatura

**Status:** aceito
**Data:** 2026-12-03

## Contexto

O MVP precisa de assinatura com integridade e auditoria, mas a contratação de provider qualificado ainda não foi definida.

## Decisão

Definir a interface `SignatureProvider`. No MVP, usar assinatura eletrônica simples com hash SHA-256 do PDF canônico, timestamp, identidade e auditoria. Evoluir para ICP-Brasil/qualificada sem alterar o domínio.

## Consequências

- Entrega inicial viável.
- Limitações jurídicas devem ser explícitas nos termos.
- Nenhuma senha de certificado é armazenada.
- Nova versão exige nova assinatura.

## Alternativas

Assinatura própria com certificado: risco jurídico e de segurança.
Adiar assinatura: bloqueia a entrega.
