# ADR 0004 — RLS e autorização no backend

**Status:** aceito
**Data:** 2026-12-03

## Contexto

Dados clínicos sensíveis e risco de acesso entre organizações.

## Decisão

Aplicar autorização em duas camadas: verificação objeto a objeto no backend e RLS no PostgreSQL. O backend usa papel autenticado e define claims por transação; `service_role` fica restrito a tarefas administrativas auditadas.

## Consequências

- Defesa em profundidade contra IDOR e erro de código.
- Testes obrigatórios de isolamento.
- Complexidade adicional em migrations e policies.

## Alternativas

Apenas autorização no backend: uma falha expõe todos os tenants.
Apenas RLS: não cobre regras de negócio e ações compostas.
