# AGENTS.md

Instrucoes para agentes de codigo que atuam no Psique AI.

## Contexto do produto

Psique AI e um SaaS clinico de documentacao psicologica. O profissional cria casos, registra resultados corrigidos e interpretacoes, produz documentos a partir de templates, revisa, assina e entrega. A IA organiza e reescreve texto, mas nao diagnostica, nao classifica, nao assina e nao entrega.

## Regras inviolaveis

1. Nunca usar dados reais de pacientes. Apenas dados sinteticos.
2. Nunca inventar resultado, sintoma, diagnostico, classificacao, referencia ou dado clinico.
3. Nunca permitir que a IA assine, aprove ou entregue documento.
4. Nunca expor segredos, tokens, chaves ou credenciais em codigo, logs, docs ou commits.
5. Nunca executar `git push`, deploy, cobranca ou alteracao de conta sem autorizacao explicita.
6. Nunca apagar trabalho existente sem autorizacao.
7. Nunca commitar `.env`, `.venv`, `node_modules`, `__pycache__` ou artefatos de build.
8. Em duvida clinica, legal ou de seguranca, parar e pedir revisao humana.

## Idioma

- Documentacao, mensagens de UI, textos clinicos e comunicacao: portugues do Brasil.
- Codigo, nomes de tabelas, endpoints, branches, commits e identificadores: ingles.
- Commits seguem Conventional Commits.

## Arquitetura

- Monolito modular: `apps/web` (Next.js) e `apps/api` (FastAPI).
- O frontend nao contem regra clinica, segredo ou acesso privilegiado ao banco.
- Autorizacao no backend + RLS no PostgreSQL; nunca confiar apenas no frontend.
- Motor de documentos deterministico; IA nao controla layout nem formato final.
- Integracoes externas via interfaces: `SignatureProvider`, `PaymentGateway`, `AIProvider`.

## Agentes

| Agente | Modelo | Papel |
|---|---|---|
| Architect | `opencode/deepseek-v4.1-flash-free` | Planejamento, arquitetura, docs e ADRs. Nao implementa codigo. |
| Developer | `opencode/mimo-v2.6-flash-free` | Implementacao de fatias verticais, testes e docs da feature. |
| Reviewer | `opencode/nemotron-3.5-super-vl-free` | Revisao de codigo, seguranca e acessibilidade. Nao altera codigo sem autorizacao. |

Fluxo obrigatorio: Architect planeja -> humano aprova -> Developer implementa -> Reviewer revisa -> humano autoriza merge. Os agentes trabalham sequencialmente, nunca em paralelo no mesmo arquivo.

## Definition of Done

- Testes relevantes passando.
- Cobertura minima de 80% no codigo novo e 90% nas regras criticas.
- Lint, typecheck e build verdes.
- Sem segredos ou dados reais.
- Documentacao e `docs/PROGRESS.md` atualizados.
- Acessibilidade basica verificada (axe sem violacao critica).
- Diff revisado e sem alteracoes fora do escopo.

## Comandos

```powershell
pnpm install
pnpm dev:web
pnpm lint:web
pnpm typecheck:web
pnpm test:web
pnpm build:web

cd apps/api
uv sync
uv run pytest
uv run ruff check .
uv run mypy app
uv run uvicorn app.main:app --reload --port 8000
```

## Handoff

Ao concluir uma tarefa, registrar em `docs/PROGRESS.md`:

- o que foi feito;
- arquivos principais;
- testes executados;
- riscos ou bloqueios;
- proximo passo sugerido.

Nao avancar automaticamente para a proxima sprint.
