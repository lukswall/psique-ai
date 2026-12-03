# ADR 0003 — Supabase como plataforma de dados

**Status:** aceito
**Data:** 2026-12-03

## Contexto

Necessidade de PostgreSQL gerenciado, autenticação, storage privado e RLS com baixo custo inicial.

## Decisão

Usar Supabase para Postgres, Auth e Storage. O backend acessa o banco com credenciais próprias; o frontend usa apenas a chave pública e JWT.

## Consequências

- Acelera o MVP.
- RLS disponível como defesa em profundidade.
- Dependência de fornecedor mitigada por Postgres padrão e camada de acesso.
- Produção exige plano pago, backups e revisão contratual.

## Alternativas

Postgres autogerenciado: mais controle, mais operação.
Firebase: modelo de dados inadequado para relações clínicas.
