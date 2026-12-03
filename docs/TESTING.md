# Testes

## 1. Estratégia

| Camada | Ferramenta | Escopo |
|---|---|---|
| Unitário web | Vitest | Funções, validadores, hooks |
| Componente | RTL + MSW | Formulários, editor, estados |
| Unitário API | Pytest | Domínio, autorização, regras |
| Integração API | Pytest + HTTPX + PostgreSQL | Repositórios, migrations, RLS |
| Contrato | OpenAPI | Compatibilidade web/API |
| E2E | Playwright | Jornadas críticas |
| Acessibilidade | axe-core | Páginas e componentes |
| IA | Pytest + mocks | Schema, injeção, evidências, regressão |
| Segurança | CodeQL e dependency review (quando habilitados), gitleaks | Dependências e segredos |
| Performance | Lighthouse/k6 | Web vitals e endpoints |

## 2. Cobertura

- 80% de código novo.
- 90%+ em autorização, documentos, assinatura, entrega e limites.
- Ratchet: cobertura não pode cair.
- Testes sem asserção real não contam.

## 3. Dados

- Apenas sintéticos.
- Fábricas determinísticas.
- Nenhum dado real em CI, preview ou IA.
- Limpeza garantida por teste.

## 4. Testes de IA

- Schema obrigatório.
- Nenhuma claim sem evidência.
- Injeção de prompt não altera comportamento.
- Isolamento entre organizações.
- Regressão com conjunto dourado.
- Custo e timeout controlados.

## 5. Acessibilidade

- axe em componentes e E2E.
- Navegação por teclado.
- Foco visível.
- Contraste.
- Zero violação crítica no CI.

## 6. Segurança

- Testes de IDOR e tenant.
- Validação de upload.
- Rate limit.
- Headers e CORS.
- Webhooks com assinatura inválida.

## 7. Gates de CI

- Lint, typecheck, testes e build.
- Cobertura mínima.
- Sonar quality gate.
- CodeQL e dependency review (quando habilitados) e gitleaks.
- E2E smoke em `main`.

## 8. Definition of Done

- Testes relevantes passando.
- Cobertura adequada.
- Sem segredos ou dados reais.
- Documentação atualizada.
- Revisão do Reviewer.
- `PROGRESS.md` atualizado.
