# ADR 0009 — CI/CD e ambientes

**Status:** aceito
**Data:** 2026-12-03

## Contexto

Necessidade de qualidade consistente, deploys previsíveis e proteção de dados.

## Decisão

GitHub Actions para CI, SonarQube Cloud para qualidade, Vercel para web e container para API. Ambientes local, preview, staging e produção, com dados sintéticos fora de produção.

## Consequências

- Checks obrigatórios antes do merge.
- Migrations e rollback documentados.
- Custo inicial baixo com free tiers.
- Produção exige planos pagos e revisão de termos.

## Alternativas

Deploy manual: arriscado e não reproduzível.
Pipeline única monolítica: feedback lento.
