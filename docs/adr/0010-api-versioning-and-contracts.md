# ADR 0010 — Versionamento de API e contratos

**Status:** aceito
**Data:** 2026-12-03

## Contexto

Web e API evoluem em ritmos diferentes e precisam de contrato claro.

## Decisão

Versionar a API em `/api/v1`, documentar com OpenAPI e validar contratos no CI. Mudanças incompatíveis exigem nova versão e período de transição.

## Consequências

- Evolução segura.
- Necessidade de disciplina em schemas e testes.
- Clientes antigos podem coexistir.

## Alternativas

Sem versionamento: quebra silenciosa de clientes.
GraphQL: complexidade desnecessária para o MVP.
