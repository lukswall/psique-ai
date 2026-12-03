# ADR 0002 — Separação web/API

**Status:** aceito
**Data:** 2026-12-03

## Contexto

O produto precisa de UI moderna, geração de DOCX/PDF, jobs assíncronos e integração com IA.

## Decisão

Manter Next.js na Vercel e FastAPI em container separado. O frontend não contém regra clínica, segredo ou acesso privilegiado ao banco.

## Consequências

- Deploy e escala independentes.
- Melhor ecossistema Python para documentos e testes.
- Duas pipelines de CI.
- Necessidade de contrato de API versionado.

## Alternativas

API Routes do Next.js: inadequadas para processamento pesado e bibliotecas Python.
Supabase Edge Functions: sem suporte ao ecossistema de documentos.
