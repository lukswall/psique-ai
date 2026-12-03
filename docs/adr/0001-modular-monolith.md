# ADR 0001 — Monólito modular

**Status:** aceito
**Data:** 2026-12-03

## Contexto

Equipe pequena, domínio coeso, máquina de desenvolvimento com 8 GB e necessidade de consistência entre caso, documento, versão, assinatura e auditoria.

## Decisão

Adotar monólito modular com fronteiras explícitas por domínio. Extrair serviços apenas quando houver necessidade comprovada de escala, times independentes ou isolamento operacional.

## Consequências

- Menos complexidade operacional.
- Transações e auditoria mais simples.
- Deploy único da API.
- Disciplina necessária para não criar acoplamento entre módulos.

## Alternativas

Microserviços desde o início: custo operacional desproporcional ao estágio.
