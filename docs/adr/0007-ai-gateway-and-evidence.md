# ADR 0007 — Gateway de IA com evidências

**Status:** aceito
**Data:** 2026-12-03

## Contexto

A IA precisa ser substituível, auditável e impedida de inventar dados clínicos.

## Decisão

Criar gateway próprio com providers plugáveis, prompts versionados, saída estruturada validada por Pydantic e vínculo obrigatório de evidências. Sem ferramentas ou execução de ações.

## Consequências

- Troca de provedor sem reescrever o domínio.
- Controle de custo e kill switch.
- Evals e regressão obrigatórias.
- Mais código de infraestrutura no início.

## Alternativas

Chamada direta ao provedor no frontend: exposição de chave e ausência de auditoria.
Uso de agente com ferramentas: risco incompatível com dados clínicos.
