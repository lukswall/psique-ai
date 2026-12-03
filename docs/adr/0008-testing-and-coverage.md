# ADR 0008 — Testes e cobertura

**Status:** aceito
**Data:** 2026-12-03

## Contexto

Produto clínico exige confiança, mas a equipe é pequena e o tempo é limitado.

## Decisão

Pirâmide de testes com Vitest/RTL/MSW no web e Pytest/HTTPX/PostgreSQL na API. Cobertura mínima de 80% no código novo e 90%+ em autorização, documentos, assinatura e entrega. IA testada com mocks e conjunto dourado.

## Consequências

- Feedback rápido e regressão confiável.
- Custo inicial de infraestrutura de testes.
- Nenhuma chamada paga no CI.

## Alternativas

Apenas E2E: lento e frágil.
Apenas unitários: não cobre integração e RLS.
