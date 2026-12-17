# Progresso

## Estado atual

**Sprint 1 e Sprint 2 concluídos e mergeados no `main`; o laudo por etapas e a correção de testes (Vineland-3, RIAS-2 e RAVLT) estão implementados e publicados no `main` em 17/12/2026, aguardando validação visual no navegador.** Identidade, organização, papéis, convites, CRP, RLS e o frontend correspondente seguem estáveis. O Sprint 2 adiciona pacientes, consentimento, casos e uma fatia fina do motor de documentos com laudo demonstrativo DOCX/PDF, mergeado em `967501d` (PR #16).

A suíte web está em **210 testes passando** com **95,83% statements / 90,81% branches / 96,37% functions / 95,9% lines**. A suíte do backend está em **136 testes passando + 50 pulados** na execução local sem `TEST_DATABASE_URL` (os testes de integração com PostgreSQL são executados no CI); as regras críticas novas têm 94% em `schemas.py`, 97% em `scoring.py`, 100% em `constants.py` e 89% em `ravlt_norms.py`. O build de produção do Next.js compila 24 rotas. O Sprint 1 foi mergeado no `main` em `5bb8df3` (PR #14); o hardening do CI entrou pelo PR #15 (`12a382c`), seguido dos PRs #10, #11 e #13 do Dependabot em 05/12/2026.

## Correção de testes — Vineland-3 (implementado localmente)

- Área "Correção de testes" em `/app/assessments`, com o **Vineland-3** disponível na categoria **Neuropsicologia**, histórico de correções recentes e ação "Abrir correção".
- Assistente em 5 etapas: identificação e vínculo com paciente; escores brutos; conversões padronizadas; dados complementares e interpretação; revisão e salvamento.
- Seis formulários do Vineland-3 no cadastro. Formulários de domínio (`*_domains`) não produzem escores por subdomínio; o wizard e o backend bloqueiam essa combinação.
- Entrevista abrangente aceita o assistente de itens 0/1/2 com base e teto. Regra aplicada: base na última sequência de 4+ itens com 2, teto na primeira sequência de 4+ itens com 0, itens anteriores à base valem 2 e o bruto é `base × 2 + soma da base ao teto`.
- Conversões de escala v, domínios, ABC, percentil, intervalo de confiança, idade equivalente, GSV e mal-adaptativos são transcritas manualmente das tabelas oficiais e exigem confirmação do profissional (`conversion_verified`).
- O sistema **não interpola, estima, classifica ou inventa** escores normativos. O PDF fornecido descreve o procedimento de correção, mas não contém itens, tabelas normativas ou regras proprietárias completas.
- Após salvar, a correção é vinculada ao paciente e exibida em `/app/assessments/[id]` e no detalhe do paciente.
- Backend: módulo `app/modules/assessments` com validações clínicas, cálculo de idade, hash SHA-256 canônico, auditoria, isolamento por tenant e rotas `GET/POST /organizations/{organization_id}/assessments` e `GET .../{assessment_id}`.
- Migration `0008_assessments` **aplicada no banco de desenvolvimento configurado**: tabela `assessments`, índices, checks, RLS ativa e políticas de select/insert por membro.
- Arquivos principais: `apps/web/src/components/app/vineland-form.tsx`, `apps/web/src/lib/assessments.ts`, `apps/web/src/app/app/assessments/page.tsx`, `.../vineland/new/page.tsx`, `.../[id]/page.tsx`, `apps/web/src/app/app/patients/[id]/page.tsx`, `apps/api/app/modules/assessments/`, `apps/api/alembic/versions/0008_assessments.py`.
- Testes: `apps/web/src/lib/assessments.test.ts`, `apps/web/src/components/vineland-form.test.tsx`, `apps/api/tests/test_assessments.py` e `apps/api/tests/integration/test_assessment_services.py`.

### Validações desta fatia

| Comando | Resultado |
|---|---|
| `pnpm --filter web lint` | OK |
| `pnpm --filter web typecheck` | OK |
| `pnpm --filter web test` | 168 passando |
| `pnpm --filter web test:coverage` | 96,23% statements / 90,76% branches / 96,28% lines |
| `pnpm --filter web build` | OK — 22 rotas |
| `uv run ruff check .` | OK |
| `uv run ruff format --check .` | OK — 92 arquivos |
| `uv run mypy app` | OK — 59 arquivos |
| `uv run pytest --cov=app --cov-report=term-missing` | 101 passando + 48 pulados; 73% total local |
| `uv run alembic upgrade head` | OK — `0007` → `0008` no banco de desenvolvimento |
| Verificação da tabela | RLS ativa; políticas `assessments_select_member` e `assessments_insert_member` |

### Riscos e pendências desta fatia

- Material proprietário: itens, tabelas normativas e regras de conversão exigem licença de uso e conferência por profissional habilitado antes de produção.
- O cálculo automático por itens cobre apenas a entrevista abrangente e depende do procedimento descrito no PDF; os demais formulários exigem escore bruto transcrito do manual.
- Sem validação visual no navegador e sem commit/PR; alterações permanecem locais.
- Cobertura total do backend abaixo de 80% apenas na execução local sem PostgreSQL; o CI executa a integração e aplica o gate de 80%.

## Correção de testes — RIAS-2 (implementado localmente)

- **RIAS-2 — Escala Reynolds de Avaliação da Inteligência, 2ª edição** adicionado à área "Correção de testes" em `/app/assessments`, categoria **Neuropsicologia**, com rota guiada `/app/assessments/rias2/new` e histórico compartilhado.
- Assistente em 5 etapas: identificação e vínculo com paciente; subtestes (escore bruto e escore T); índices (CIX, VIX, NIX e opcionais CMX/SPI); interpretação; revisão e salvamento.
- Bateria principal obrigatória: Verbal Reasoning, Guess What, Odd-Item Out e What's Missing?, com índices CIX, VIX e NIX. Blocos opcionais entram em pares: memória (Verbal Memory + Nonverbal Memory, com CMX) e processamento rápido (dois subtestes + SPI).
- Os nomes oficiais dos dois subtestes de processamento rápido do RIAS-2 não foram confirmados em fonte primária licenciada; a UI usa rótulos descritivos internos e orienta a conferir os nomes no material oficial.
- Sem tabelas normativas licenciadas, o sistema **não calcula** escores T, padronizados, percentis ou índices: o profissional transcreve as conversões oficiais e confirma a conferência (`conversion_verified`). Percentil e intervalo de confiança são validados (limites, nível e contenção do escore padrão).
- Backend generalizado com união discriminada por `instrument_code` (`vineland3` | `rias2`), mantendo compatibilidade com as correções Vineland existentes. O histórico passou a expor `primary_score` e `primary_score_label` (ABC ou CIX).
- Migration `0009_assessments_multi` **aplicada no banco de desenvolvimento configurado**: renomeia `abc_score` para `primary_score` e substitui os checks fixos de Vineland por um check combinado de instrumento/formulário (`vineland3` com os seis formulários; `rias2` com `full_battery`).
- Arquivos principais: `apps/web/src/components/app/rias2-form.tsx`, `apps/web/src/app/app/assessments/rias2/new/page.tsx`, `apps/web/src/lib/assessments.ts`, `apps/web/src/lib/api/types.ts`, `apps/web/src/app/app/assessments/page.tsx`, `apps/web/src/app/app/assessments/[id]/page.tsx`, `apps/web/src/app/app/patients/[id]/page.tsx`, `apps/api/app/modules/assessments/`, `apps/api/alembic/versions/0009_assessments_multi_instrument.py`.
- Testes: `apps/web/src/lib/assessments.test.ts`, `apps/web/src/components/rias2-form.test.tsx`, `apps/web/src/components/vineland-form.test.tsx`, `apps/api/tests/test_assessments.py` e `apps/api/tests/integration/test_assessment_services.py`.

### Validações desta fatia

| Comando | Resultado |
|---|---|
| `pnpm --filter web lint` | OK |
| `pnpm --filter web typecheck` | OK |
| `pnpm --filter web test:coverage` | 180 passando; 95,60% statements / 90,11% branches / 95,65% lines |
| `pnpm --filter web build` | OK — 23 rotas, incluindo `/app/assessments/rias2/new` |
| `uv run ruff check .` | OK |
| `uv run ruff format --check .` | OK — 93 arquivos |
| `uv run mypy app` | OK — 59 arquivos |
| `uv run pytest --cov=app` | 117 passando + 49 pulados; 93% em `schemas.py`, 94% em `scoring.py` |
| `uv run alembic upgrade head` | OK — `0008` → `0009_assessments_multi` no banco de desenvolvimento |

### Riscos e pendências desta fatia

- Material proprietário: subtestes, tabelas normativas e regras de conversão do RIAS-2 exigem licença de uso e conferência por profissional habilitado antes de produção.
- Os nomes oficiais dos subtestes de processamento rápido precisam ser confirmados no manual licenciado e, se necessário, ajustados nos rótulos.
- Sem validação visual no navegador e sem commit/PR; alterações permanecem locais.
- O serviço de avaliações depende dos testes de integração com PostgreSQL (pulados localmente sem `TEST_DATABASE_URL`) para cobertura completa; o CI executa essa suíte.

## Correção de testes — RAVLT (implementado localmente)

- **RAVLT — Teste de Aprendizagem Auditivo-Verbal de Rey** adicionado à área "Correção de testes" em `/app/assessments`, categoria **Neuropsicologia**, com rota guiada `/app/assessments/ravlt/new` e histórico compartilhado no paciente.
- Assistente em 5 etapas: identificação e vínculo com paciente; tentativas de aprendizagem A1–A5; interferência, evocação e reconhecimento (B1, A6, A7, R e acertos de reconhecimento opcionais); interpretação; revisão e salvamento.
- Correção automática dos 14 indicadores: A1–A5, B1, A6, A7, R, Total, ALT, VE, IP e IR. Fórmulas confirmadas na planilha: Total = soma A1–A5; ALT = Total − 5 × A1; VE = A7 ÷ A6; IP = B1 ÷ A1; IR = A6 ÷ A5.
- `R` é transcrito manualmente no intervalo de −50 a 15. Os acertos de reconhecimento (0–50) ficam apenas como referência; a regra `acertos − 35` não é aplicada.
- Tabelas normativas extraídas da planilha licenciada `RAVLT.xlsx`: 12 faixas etárias, 14 indicadores por faixa, 168 tabelas. SHA-256 da origem: `0390B74F2A73F31361C138B3F0FED4F5937D70AD3E2A9C0C2F9B7CE480B9F11B`; versão `ravlt-planilha-2026-12-14`; checksum do JSON `e137081bc70ad029250ef01d05e13dffcadee659c6c0a1ae67a85b46c9eace05`. A planilha, o JSON normativo e o script extrator **não são versionados** e permanecem apenas no ambiente local (bloqueados pelo `.gitignore`). Os testes de RAVLT usam uma fixture normativa sintética (`tests/synthetic_ravlt.py`), sem valores da planilha licenciada, de modo que rodam no CI mesmo sem o arquivo local; a integração RAVLT também usa a fixture sintética.
- Consulta normativa reproduz o `VLOOKUP` aproximado com busca binária na ordem original das linhas, sem interpolação. Paridade validada em 168/168 amostras em cache; escores acima do maior limite seguem a última linha da tabela (como no Excel), escores abaixo do primeiro limite e células de percentil vazias ficam `norm_unavailable`.
- Particularidades da planilha são preservadas e documentadas em `docs/RAVLT.md`: limites fora de ordem, duplicados, lacunas, o rótulo `75-95` sem classificação auxiliar e avisos estruturais por faixa.
- Quando o denominador é zero, VE, IP ou IR ficam `not_calculable`, sem percentil. A faixa `80+` exibe aviso para confirmar o limite superior no manual licenciado.
- `primary_score` do RAVLT é o Total (0–75), com rótulo `Total (A1-A5)`. O detalhe exibe escore bruto, percentil, classificação, função cognitiva, situação e motivo de indisponibilidade por indicador, além da curva de aprendizagem em SVG autocontido com tabela acessível e séries Esperado (P50) e Mínimo (P25) da planilha.
- Nomes completos e funções cognitivas reproduzidos da planilha (colunas A e F) foram incorporados aos indicadores: `full_name` e `cognitive_function` no backend/schema e exibição junto à sigla no assistente e no detalhe (ex.: `ALT — Aprendizagem ao longo das tentativas`). Rótulos e funções são iguais nas 12 abas; tabelas e séries de referência são fornecidas pelo arquivo normativo local, não versionado. Correções antigas recebem os campos na leitura via `fill_descriptive_metadata`, sem alterar o hash.
- Exportação local no detalhe: **Baixar gráfico (PNG)** (SVG clonado com `xmlns`, fundo branco explícito, cores hex, título, paciente, data, faixa, legenda, valores obtidos e nota; rasterizado em canvas a 2×) e **Baixar dados (CSV)** (UTF-8 BOM, separador `;`, CRLF; metadados, entradas, indicadores com nome completo/função cognitiva/situação/observação, curva da faixa com 13 séries, avisos e interpretação). Arquivos gerados no navegador, sem envio a terceiros.
- Migration `0010_ravlt` **aplicada no banco de desenvolvimento configurado**: relaxa `ck_assessments_primary_score` (RAVLT 0–75; Vineland/RIAS 20–200) e inclui `ravlt` com formulário `full_form` em `ck_assessments_instrument_form`.
- Arquivos principais: `apps/web/src/components/app/ravlt-form.tsx`, `apps/web/src/components/app/ravlt-export-buttons.tsx`, `apps/web/src/lib/assessment-export.ts`, `apps/web/src/app/app/assessments/ravlt/new/page.tsx`, `apps/web/src/app/app/assessments/[id]/page.tsx`, `apps/web/src/lib/assessments.ts`, `apps/web/src/lib/api/types.ts`, `apps/api/app/modules/assessments/constants.py`, `.../scoring.py`, `.../schemas.py`, `.../service.py`, `apps/api/app/modules/assessments/ravlt_norms.py`, `.../data/ravlt_norms.json` (local, não versionado), `apps/api/scripts/extract_ravlt_norms.py` (local, não versionado), `apps/api/alembic/versions/0010_ravlt.py` e `docs/RAVLT.md`.
- Testes: `apps/web/src/lib/assessments.test.ts`, `apps/web/src/lib/assessment-export.test.ts`, `apps/web/src/components/ravlt-form.test.tsx`, `apps/web/src/components/ravlt-export-buttons.test.tsx`, `apps/api/tests/test_assessments.py`, `apps/api/tests/test_ravlt.py`, `apps/api/tests/synthetic_ravlt.py` e `apps/api/tests/integration/test_assessment_services.py`.

### Validações desta fatia

| Comando | Resultado |
|---|---|
| `pnpm --filter web lint` | OK |
| `pnpm --filter web typecheck` | OK |
| `pnpm --filter web test:coverage` | 210 passando; 95,83% statements / 90,81% branches / 96,37% functions / 95,9% lines |
| `pnpm --filter web build` | OK — 24 rotas, incluindo `/app/assessments/ravlt/new` |
| `uv run ruff check .` | OK |
| `uv run ruff format --check .` | OK — 97 arquivos |
| `uv run mypy app` | OK — 60 arquivos |
| `uv run pytest` | 136 passando + 50 pulados (execução local sem `TEST_DATABASE_URL`); cobertura unitária 78% e regras RAVLT com 94% em `schemas.py`, 97% em `scoring.py`, 100% em `constants.py`, 89% em `ravlt_norms.py` |
| `uv run alembic upgrade head` | OK — `0009_assessments_multi` → `0010_ravlt` no banco de desenvolvimento |
| Verificação dos checks | `ck_assessments_primary_score` e `ck_assessments_instrument_form` incluem RAVLT com `full_form` |

### Riscos e pendências desta fatia

- As tabelas normativas são proprietárias. O uso em produção exige licença, manual oficial e conferência por profissional habilitado. A planilha licenciada, o JSON extraído e o script de extração não são versionados e não devem ser expostos no repositório.
- A reprodução preserva anomalias da planilha para manter paridade; qualquer correção dessas anomalias exige nova versão normativa, novo checksum e revisão clínica.
- A paridade foi validada com os valores em cache das amostras extraídas; casos sintéticos adicionais de conferência com a planilha ainda devem ser incorporados antes de produção.
- Os testes automatizados usam apenas a fixture sintética `tests/synthetic_ravlt.py`; a fixture web `apps/web/src/test/ravlt-fixture.ts` também foi sanitizada e não contém séries ou metadados reais da planilha.
- O wizard, o detalhe, a curva de aprendizagem e os downloads PNG/CSV do RAVLT ainda não foram validados visualmente no navegador.
- Publicado no `main` em 17/12/2026; validação visual no navegador ainda pendente.

### Publicação no GitHub (17/12/2026)

- Push realizado para `origin/main` em `lukswall/psique-ai`: `5cd70b8` (`chore: ignore licensed clinical assessment materials`), `82f1c15` (`fix(auth): tolerate small clock skew in JWT validation`), `5598e68` (`feat(api): add multi-instrument assessment scoring and persistence`), `a7f02e7` (`feat(auth): add development-only auto-login option`), `5e5e65a` (`feat(web): add assessment corrections, RAVLT export and stepped report wizard`) e `71d04a9` (`docs: document assessment corrections, RAVLT rules and test status`), seguido do commit desta atualização de documentação.
- Confirmado que `RAVLT.xlsx`, `apps/api/app/modules/assessments/data/ravlt_norms.json` e `apps/api/scripts/extract_ravlt_norms.py` **não** estão versionados: permanecem apenas no ambiente local e são bloqueados pelo `.gitignore`. Os testes de RAVLT usam a fixture sintética `apps/api/tests/synthetic_ravlt.py`; a fixture web `apps/web/src/test/ravlt-fixture.ts` foi sanitizada.
- O repositório permanece **público** por decisão explícita do usuário; nenhuma licença proprietária foi adicionada e a visibilidade não foi alterada. Como repositório público permite clonagem, a proteção contra cópia depende de licença/termos e da manutenção dos dados normativos licenciados fora do Git.
- Permanecem nas fontes e na documentação rótulos, funções cognitivas, fórmulas e descrições de anomalias derivadas da planilha (sem tabelas normativas ou séries de referência); revisar antes de eventual produção ou mudança de licenciamento.
- A suíte de integração local completa segue com falhas pré-existentes causadas pelo estado do banco de desenvolvimento (dados sintéticos antigos e função `app.create_organization` desatualizada); o CI executa a suíte de integração com PostgreSQL limpo.

### Acesso local de desenvolvimento (temporário)

- Login contornado **apenas no ambiente local** por `DEV_AUTO_LOGIN=true` em `apps/web/.env.local`. O middleware entra automaticamente com uma conta sintética confirmada, mantendo sessão Supabase real, JWT, RLS e autorização do backend — a autenticação não foi removida.
- Conta, organização e paciente são sintéticos. As credenciais ficam somente no `.env.local` (ignorado pelo git) e não devem ir para produção, documentação ou commits. As variáveis estão documentadas sem valores em `apps/web/.env.example`.
- Corrigido o erro `Next.js encountered the unstable value Date.now() while prerendering`: `getMe` chama `connection()` antes de criar o cliente Supabase. As páginas autenticadas declaram `instant = false`, conforme a documentação do Next 16, para optar por renderização bloqueante e eliminar os avisos de Cache Components.
- Corrigidos aninhamentos inválidos de `<div>` (Badge) dentro de `<p>` em `/app`, `/app/invites` e `/app/settings/organization`, que causavam erro de hidratação no navegador.
- A verificação JWT passou a tolerar 60s de diferença de relógio (`JWT_LEEWAY_SECONDS`), com teste para `iat` no futuro; o relógio local estava cerca de 4s atrasado em relação ao Supabase.
- Validação manual da fatia anterior: `/app`, `/app/assessments`, `/app/assessments/vineland/new?patient_id=...`, `/app/invites` e `/app/settings/organization` respondem 200 sem avisos de prerender; na última validação completa, 194 testes web, 131 backend + 50 pulados, lint, typecheck e build com 24 rotas verdes.
- Próximo passo: validar os wizards do Vineland-3, RIAS-2 e RAVLT no navegador e, ao concluir, remover o auto-login e as variáveis `DEV_*` ou mantê-las apenas como opção local documentada.


## Sprint 2 — concluído

### Objetivo entregue

Fatia vertical fina: cadastrar paciente sintético, registrar consentimento, abrir caso, criar laudo neuropsicológico adulto a partir do template demonstrativo, pré-visualizar, editar com nova versão e baixar DOCX; PDF em ambiente Linux com WeasyPrint. Sem IA, aprovação, assinatura, entrega ou storage.

### Backend

- Modelos `Patient`, `Consent`, `Case`, `DocumentTemplate`, `Document` e `DocumentVersion`.
- Migration `0007_patients_cases_documents` com seis tabelas, constraints, índices, RLS, grants e seed do template `laudo_neuropsicologico_adulto_v1`.
- Serviços e schemas de pacientes, consentimentos, casos e documentos.
- Criação de documento com snapshot JSONB imutável e hash SHA-256 canônico.
- Exportação DOCX via `docxtpl` e PDF via WeasyPrint, com fallback `503 pdf_unavailable` quando Pango não está disponível.
- Validações: CRP, consentimento ativo, caso aberto, template ativo, mesmo tenant, seções obrigatórias e limites de tamanho.
- Auditoria: `patient.created`, `patient.updated`, `consent.granted`, `consent.revoked`, `case.created`, `case.closed`, `case.reopened`, `document.created`, `document.version_created`, `document.exported`, sem conteúdo clínico.
- Rotas: pacientes, consentimentos, casos, templates e documentos em `app/api/v1/routes/`.
- Template DOCX demonstrativo gerado por `scripts/build_demo_template.py`; template HTML espelho para PDF.
- Testes: `test_clinical_services.py`, `test_clinical_routes.py`, `test_document_renderer.py`, atualizações em `test_models.py` e `test_rls.py`.

### Frontend

- `/app/patients`: lista, busca por nome, estado vazio e ação "Novo paciente".
- `/app/patients/new`: cadastro com validação de nome, nascimento e e-mail opcional.
- `/app/patients/[id]`: dados, consentimento (registrar/revogar), casos e abertura de novo caso.
- `/app/cases/[id]`: documentos do caso, ação "Criar laudo" e fechar/reabrir com confirmação.
- `/app/documents/new?case_id=`: assistente do laudo em etapas, com template demonstrativo, local, data e bloqueio por consentimento/caso/template.
- `/app/documents/[id]`: pré-visualização em React, download DOCX/PDF e edição em etapas com nova versão.
- Assistente com progresso, navegação entre etapas, validação por etapa e revisão final antes de criar/salvar.
- Navegação autenticada ganhou "Pacientes"; "Documentos" permanece como item futuro.
- Estados de erro em PT-BR, `aria-invalid`, `aria-describedby`, confirmação em ações destrutivas e axe nos formulários clínicos.
- Download via `fetch` autenticado com `Content-Disposition` e `Cache-Control: no-store`.

### Testes executados

| Comando | Resultado |
|---|---|
| `uv run ruff check .` | OK |
| `uv run ruff format --check .` | OK |
| `uv run mypy app` | OK — 52 arquivos |
| `uv run pytest --cov=app --cov-fail-under=80` | 127 passando, 1 pulado, 95,01% |
| `alembic upgrade head` local | OK — `0001` → `0007` |
| `alembic upgrade head` Supabase staging | OK — `0006` → `0007`; RLS ativa nas seis tabelas e template semeado |
| `pnpm --filter web lint` | OK |
| `pnpm --filter web typecheck` | OK |
| `pnpm --filter web test:coverage` | 136 testes, 97,04% statements, 92,55% branches |
| `pnpm --filter web build` | OK — 19 rotas |
| `pnpm format:check` | OK |
| CI API no PR #16 | 128 passando no Linux, incluindo o golden test de PDF com WeasyPrint |
| CI Web no PR #16 | 130 passando; gitleaks e Vercel verdes |
| CI API e CI Web no `main` | Verdes após o merge |
| Vercel produção | Deploys de `psique-ai` e `api` concluídos; `/health` da API responde `200` |

### Riscos e bloqueios do Sprint 2

- Template demonstrativo sem validação clínica; exige curadoria de dois profissionais antes de uso real.
- WeasyPrint no Windows requer GTK/Pango; PDF é validado em CI/staging Linux. O DOCX é o artefato local garantido.
- Matriz final de papéis para dados clínicos ainda aguarda revisão humana/jurídica.
- Sem storage, assinatura, aprovação formal ou entrega nesta fatia.

### Próximo passo do Sprint 2

1. Validar o fluxo no navegador em staging com dados sintéticos.
2. Corrigir eventuais achados de uso e acessibilidade.
3. Planejar o Sprint 3 (instrumentos e resultados corrigidos) sem avançar automaticamente.

## Melhoria pós-merge — laudo por etapas

- Criação e edição do laudo reorganizadas em 8 etapas: identificação, motivo, procedimentos, resultados, interpretação, conclusão, referências e revisão/fechamento.
- "Avançar" valida apenas a etapa atual; voltar ou clicar em uma etapa concluída preserva o conteúdo já preenchido.
- A revisão final permite editar cada bloco, exige local e data e mostra o resumo antes de criar o rascunho ou salvar a nova versão.
- Nenhuma versão parcial é gravada: a persistência continua acontecendo apenas na conclusão, preservando o snapshot imutável.
- Arquivos principais: `apps/web/src/components/app/document-wizard.tsx`, `document-form.tsx`, `document-edit-form.tsx`, `lib/clinical.ts`, `lib/validation/clinical.ts` e as páginas de novo laudo/detalhe.
- Testes: 136 passando; 97,04% statements / 92,55% branches / 97,13% lines; lint, typecheck, build e Prettier verdes.
- Pendente: validação visual no navegador, revisão e commit/PR.

## Sprint 1 — concluído

### Backend

- Configuração `SUPABASE_URL`, `SUPABASE_JWT_AUD`, `SUPABASE_SERVICE_ROLE_KEY` e `FRONTEND_URL`.
- Validação de JWT via JWKS (`ES256`/`RS256`), issuer e audience, sem JWT secret.
- Sessão autenticada por transação com `SET LOCAL ROLE authenticated` e `request.jwt.claims`.
- Envelope padronizado de erros e `request_id`.
- Endpoints `/me`, organizações, membros e convites.
- Serviço de auditoria para criação de organização, convites, papéis e remoções.
- Cliente da Admin API do Supabase para `generateLink` com `service_role` apenas no backend.
- CRP em `users.crp_number` + `users.crp_uf`, obrigatório na criação da organização.
- Convites com expiração de 7 dias, revogação, aceite único e validação de e-mail.
- Proteção do `owner` contra remoção e rebaixamento.

### Banco e RLS

- `0003_identity_tenancy`: CRP, invites, constraints e índices.
- `0004_rls_policies`: funções `security definer`, policies, grants e trigger de proteção do owner.
- `0005_enable_rls_invites`: habilita RLS em `invites`.
- `0006_invite_discovery`: convidado enxerga a organização do convite; ator enxerga o próprio evento de auditoria.
- Migrations `0001` → `0006` aplicadas no PostgreSQL local e no Supabase staging.
- RLS validada no staging com dois usuários sintéticos:
  - membro enxerga a própria organização e o próprio evento de auditoria;
  - psicólogo não consegue criar convite;
  - usuário de outra organização não enxerga dados;
  - convite pendente aparece para o convidado antes do aceite.

### Frontend

- `@supabase/supabase-js` e `@supabase/ssr` adicionados.
- Clientes Supabase para navegador e servidor com cookies.
- `proxy.ts` renova a sessão e protege `/app` e `/onboarding`.
- Páginas `/login`, `/signup`, `/forgot-password`, `/reset-password` e `/auth/callback`.
- Callback trata `code`, `token_hash` e tokens no hash (convite/recuperação).
- Callback limpa tokens e código da URL/histórico antes de redirecionar.
- Onboarding com nome, organização, CRP e UF; validação no cliente e no servidor.
- Shell autenticado com navegação, seletor de organização, papel, avatar e logout.
- Visão geral com convites pendentes e aceite no app.
- `/app/invites`: criação, link copiável, estado de usuário existente e revogação.
- `/app/settings/organization`: edição do nome, lista de membros, troca de papel e remoção.
- Estados de carregamento, erro, vazio e sucesso em português.
- CSP atualizada para permitir a API e o projeto Supabase configurados.
- Página inicial atualizada para o Sprint 1 e com CTAs de entrar/criar conta.
- Acessibilidade: labels, `aria-invalid`, `aria-describedby`, `aria-live`, foco visível e axe nos testes.

## Validações executadas

| Comando | Resultado |
|---|---|
| `pnpm --filter web lint` | OK |
| `pnpm --filter web typecheck` | OK |
| `pnpm --filter web test:coverage` | 97 testes, 98,66% statements/lines, 95,26% branches |
| `pnpm --filter web build` | OK — 13 rotas; `proxy.ts` reconhecido como Proxy |
| `uv run ruff check .` | OK (última execução) |
| `uv run ruff format --check .` | OK (última execução) |
| `uv run mypy app` | OK (última execução) |
| `uv run pytest --cov=app --cov-fail-under=80` | 102 testes, 97,41% de cobertura |
| `alembic upgrade head` local | OK — `0001` → `0006` |
| `alembic upgrade head` Supabase staging | OK — `0004` → `0006` |
| Smoke test de RLS no staging | OK — isolamento e convite validados |
| `pnpm --filter web test` | 97 testes passando |
| `git push` + PR | OK — PR #14 mergeado em `5bb8df3` |
| PR #15 (CI hardening) | Mergeado em `12a382c`; Dependabot #10/#11/#13 mergeados em 05/12/2026 |
| gitleaks v3 no `main` | OK — job `secrets` executou a action v3 com sucesso |

## Sprint 0 — histórico

- Repositório privado `https://github.com/lukswall/psique-ai`, `main` em `ac1f0c3`.
- Toolchain: pnpm 12.26.0, uv 0.13.12, Python 3.12.16, Node 24.
- Next.js 16.4.6, React 19.3.1, Tailwind 4.3.5, shadcn/ui com Radix.
- FastAPI, Pydantic, SQLAlchemy e Alembic.
- Healthcheck, request ID, CORS, logging, headers de segurança e tratamento de erros.
- Modelos iniciais e migrations `0001`/`0002`.
- CI Web, CI API e Security verdes; gitleaks ativo.
- Storybook 11 com addon de acessibilidade.
- Supabase staging conectado por conexão direta (porta 5432).
- Vercel com projetos `psique-ai`, `web` e `api`; consolidação concluída em 05/12/2026 (web renomeado para `psique-ai`, projeto da raiz removido).

## Bloqueios

- Validação ponta a ponta no staging ainda não foi feita pelo navegador (cadastro → onboarding → convite → aceite).
- Fluxo de laudo do Sprint 2 ainda não foi validado manualmente no navegador em staging.
- Correções do Vineland-3, do RIAS-2 e do RAVLT ainda não foram validadas visualmente no navegador; as migrations `0008`, `0009` e `0010` já estão aplicadas no banco de desenvolvimento.
- Itens, tabelas normativas e regras de conversão do Vineland-3, do RIAS-2 e do RAVLT exigem licença de uso e conferência por profissional habilitado; o sistema não estima nem inventa escores.
- Nomes oficiais dos dois subtestes de processamento rápido do RIAS-2 ainda não foram confirmados em fonte primária licenciada.
- A planilha do RAVLT contém anomalias estruturais preservadas por paridade; elas precisam ser conferidas no manual licenciado antes de produção.
- Formato oficial do CRP e matriz final de acesso a dados clínicos aguardam revisão humana/jurídica.
- Template de laudo demonstrativo sem validação clínica formal.
- Envio de e-mail transacional próprio não configurado; em staging o link do convite é exibido ao admin.
- Sonar, Sentry, IA, assinatura e pagamento não configurados.
- Vercel consolidada em 05/12/2026: `psique-ai` (root `apps/web`) e `api`; projeto legado da raiz removido.
- Deploy de produção do Sprint 1 ainda não foi executado; previews da Vercel estão verdes.

## Próximo passo

1. Validar no navegador em staging o fluxo paciente → consentimento → caso → laudo → download DOCX/PDF, com dados sintéticos.
2. Validar as correções do Vineland-3, do RIAS-2 e do RAVLT no navegador com dados sintéticos, incluindo base/teto, formulários de domínio, blocos opcionais, curva de aprendizagem e vínculo ao paciente.
3. Obter e revisar as tabelas oficiais licenciadas do Vineland-3, do RIAS-2 e do RAVLT (incluindo os nomes oficiais dos subtestes de processamento rápido e as anomalias da planilha do RAVLT) com profissional habilitado antes de qualquer uso em produção.
4. Corrigir eventuais achados de uso e acessibilidade.
5. Planejar a próxima sprint sem avançar automaticamente; não commitar nem publicar sem autorização.

## Decisões recentes

- Sprint 2 antecipa uma fatia fina do motor de documentos (laudo DOCX/PDF demonstrativo) para permitir o primeiro teste de criação de laudo.
- Conteúdo de documento é snapshot JSONB imutável por versão, com hash SHA-256 canônico e template/versão pinados.
- Consentimento ativo `document_generation` é obrigatório para criar e exportar; exportação revalida CRP, consentimento e caso aberto.
- DOCX via `docxtpl` é o artefato garantido no Windows; PDF via WeasyPrint é validado em CI/staging Linux.
- Todos os membros ativos podem gerenciar dados clínicos provisoriamente; matriz final pendente.
- Arquivos são gerados sob demanda, transmitidos com `Cache-Control: no-store` e não são armazenados nesta etapa.
- RLS aplicada com `SET LOCAL ROLE authenticated` + claims por transação, validada no staging.
- Convites usam `generateLink` no backend; `service_role` nunca vai ao navegador.
- `owner` único por organização, protegido por trigger; transferência de propriedade fora do Sprint 1.
- CRP provisoriamente validado como 4–6 dígitos + UF; confirmar formato oficial antes de bloquear emissão.
- Frontend usa a primeira membership ativa e permite troca por cookie quando há mais de uma.
- Cobertura web exclui composição server-side e glue de framework; fluxos de cliente, regras e componentes são testados.
- RAVLT usa correção completa com tabelas normativas versionadas em JSON e checksum; não usa Google Sheets em runtime.
- RAVLT aceita `R` manual (−50 a 15), mantém acertos de reconhecimento apenas como referência e não aplica `acertos − 35`.
- A consulta normativa do RAVLT usa busca binária aproximada, sem interpolação; anomalias da planilha são preservadas e documentadas.
- Dados normativos licenciados do RAVLT (planilha, JSON extraído e script extrator) ficam fora do Git; `.gitignore` bloqueia `data/`, planilhas Excel e o extrator.
- `proxy.ts` substitui `middleware.ts` no Next.js 16.
