# ADR 0005 — Motor determinístico de documentos

**Status:** aceito
**Data:** 2026-12-03

## Contexto

Documentos psicológicos exigem formatação previsível, versionamento e reprodutibilidade. IA generativa não garante layout.

## Decisão

Gerar DOCX com `docxtpl` e PDF com `WeasyPrint` a partir de templates versionados e dados validados. A IA produz apenas conteúdo textual revisável, nunca formatação final.

## Consequências

- Saída reproduzível e testável com golden files.
- Templates exigem curadoria clínica.
- Necessidade de snapshot de dados por versão.

## Alternativas

Geração de PDF pela IA: imprevisível e não auditável.
Editor livre sem template: inconsistência e risco formal.
