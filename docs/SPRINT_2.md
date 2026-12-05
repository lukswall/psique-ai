# Sprint 2 — Paciente, Caso e Primeiro Laudo Demonstrativo

Status: **aprovado em 05/12/2026; implementado na branch `feat/sprint-2-first-report` aguardando revisão e merge.**

## 1. Objetivo

Entregar uma fatia vertical fina que permita a um profissional com CRP:

1. cadastrar um paciente sintético;
2. registrar o consentimento para geração de documento;
3. abrir um caso;
4. criar um laudo neuropsicológico adulto a partir de um template demonstrativo;
5. visualizar o conteúdo e baixar DOCX (e PDF em ambiente Linux).

IA, aprovação formal, assinatura e entrega ficam fora deste sprint.

### Ajuste de escopo

O roadmap original previa pacientes/casos no Sprint 2 e o motor de documentos no Sprint 4. A pedido do product owner (05/12/2026), o Sprint 2 antecipa uma versão mínima do motor de documentos para permitir o primeiro teste de criação de laudo. O restante do Sprint 4 (catálogo de templates, storage, golden files completos) permanece no roadmap.

## 2. Critério de saída (demo)

Com dois usuários sintéticos em organizações diferentes:

1. Owner com CRP cria o paciente "Paciente Sintético Alfa", registra consentimento v1 e abre um caso.
2. Cria um laudo adulto preenchendo motivo, procedimentos, resultados, interpretação e conclusão.
3. Pré-visualiza o documento e baixa o DOCX; em staging/CI, baixa também o PDF.
4. O arquivo contém nome/CRP do profissional, identificação do paciente, seções preenchidas e o aviso "DOCUMENTO DEMONSTRATIVO — NÃO ASSINADO".
5. Paciente sem consentimento ativo ou caso fechado não permite criar/exportar laudo, com erro claro.
6. Usuário da outra organização recebe `404` em paciente, caso e documento.
7. Eventos de auditoria registrados sem conteúdo clínico.

## 3. Decisões

| ID | Decisão |
|---|---|
| D1 | O Sprint 2 inclui uma fatia fina de documentos, antecipando parte do Sprint 4. |
| D2 | Primeiro documento: laudo neuropsicológico adulto, template `laudo_neuropsicologico_adulto_v1`. |
| D3 | O template é demonstrativo, marcado como não validado clinicamente, e todo arquivo exportado leva o aviso "DOCUMENTO DEMONSTRATIVO — DADOS SINTÉTICOS — NÃO ASSINADO". |
| D4 | DOCX via `docxtpl`; PDF via WeasyPrint. O DOCX é o artefato garantido no Windows local; o PDF é validado em CI/staging Linux (ver riscos). |
| D5 | Conteúdo do documento é um snapshot JSONB por versão; o template e a versão ficam pinados; versões são imutáveis. |
| D6 | Consentimento ativo do tipo `document_generation` é obrigatório para criar e exportar. Exportação revalida consentimento, caso aberto e CRP. |
| D7 | Todos os membros ativos (`owner`, `admin`, `psychologist`) podem gerenciar dados clínicos nesta fatia; a matriz final de papéis aguarda revisão humana/jurídica. |
| D8 | Nenhuma IA, aprovação, assinatura, entrega ou storage nesta fatia; o arquivo é gerado sob demanda e transmitido com `Cache-Control: no-store`. |
| D9 | Eventos de auditoria guardam apenas IDs, tipo e formato; nunca nome, conteúdo clínico ou texto do laudo. |
| D10 | Caso fechado só é reaberto com evento de auditoria; criar documento exige caso aberto. |

## 4. Modelo de dados (migration `0007_patients_cases_documents`)

### `patients`

| Campo | Tipo |
|---|---|
| `id` | uuid PK |
| `organization_id` | uuid FK organizations |
| `full_name` | varchar(200) |
| `birth_date` | date |
| `email` | varchar(320) nulo |
| `phone` | varchar(30) nulo |
| `status` | varchar(20): `active`, `archived` |
| `created_by` | uuid FK users |
| `created_at` / `updated_at` | timestamptz |

- Sem CPF, endereço ou outro dado excessivo.
- Índices em `(organization_id, status)` e `lower(full_name)`.

### `consents`

| Campo | Tipo |
|---|---|
| `id` | uuid PK |
| `organization_id` | uuid FK organizations |
| `patient_id` | uuid FK patients |
| `type` | varchar(40): `document_generation` |
| `version` | varchar(20) |
| `granted_at` | timestamptz |
| `granted_by` | uuid FK users |
| `revoked_at` | timestamptz nulo |
| `created_at` | timestamptz |

- Índice único parcial: um consentimento ativo por `(patient_id, type)`.
- Revogação não apaga o histórico.

### `cases`

| Campo | Tipo |
|---|---|
| `id` | uuid PK |
| `organization_id` | uuid FK organizations |
| `patient_id` | uuid FK patients |
| `title` | varchar(200) |
| `status` | varchar(20): `open`, `closed` |
| `opened_at` | timestamptz |
| `closed_at` | timestamptz nulo |
| `created_by` | uuid FK users |
| `created_at` / `updated_at` | timestamptz |

- Check: `closed_at` preenchido se e somente se `status = 'closed'`.
- Índices em `(organization_id, status)` e `patient_id`.

### `document_templates`

| Campo | Tipo |
|---|---|
| `id` | uuid PK |
| `organization_id` | uuid nulo (template de sistema) |
| `code` | varchar(80) |
| `name` | varchar(200) |
| `document_type` | varchar(40): `laudo`, `relatorio`, `parecer`, `atestado`, `declaracao` |
| `version` | integer |
| `template_file` | varchar(255) |
| `status` | varchar(20): `active`, `archived` |
| `is_system` | boolean |
| `created_at` | timestamptz |

- Único em `(code, version)`.
- Seed via migration com o template demonstrativo; sem CRUD nesta fatia.
- Leitura liberada a membros da organização ou templates de sistema.

### `documents`

| Campo | Tipo |
|---|---|
| `id` | uuid PK |
| `organization_id` | uuid FK organizations |
| `case_id` | uuid FK cases |
| `template_id` | uuid FK document_templates |
| `template_version` | integer (pinado) |
| `document_type` | varchar(40) |
| `title` | varchar(200) |
| `status` | varchar(20): apenas `draft` alcançável |
| `current_version_no` | integer |
| `created_by` | uuid FK users |
| `created_at` / `updated_at` | timestamptz |

### `document_versions`

| Campo | Tipo |
|---|---|
| `id` | uuid PK |
| `document_id` | uuid FK documents |
| `version_no` | integer |
| `content` | jsonb |
| `content_hash` | char(64) (SHA-256 do JSON canônico) |
| `created_by` | uuid FK users |
| `created_at` | timestamptz |

- Único em `(document_id, version_no)`.
- Sem policy de update/delete para `authenticated`; versões são imutáveis.
- `content` guarda o snapshot de identificação do paciente e do profissional, além das seções.

### Formato do `content`

```json
{
  "patient": { "full_name": "...", "birth_date": "1990-01-01" },
  "professional": { "full_name": "...", "crp": "12345/SP" },
  "sections": {
    "motivo": "...",
    "procedimentos": "...",
    "resultados": "...",
    "interpretacao": "...",
    "conclusao": "...",
    "referencias": "..."
  },
  "place": "...",
  "date": "2026-12-05"
}
```

## 5. RLS (na migration `0007`)

| Tabela | SELECT | INSERT | UPDATE | DELETE |
|---|---|---|---|---|
| `patients` | membro da org | membro da org | membro da org | — |
| `consents` | membro da org | membro da org | membro da org (revogar) | — |
| `cases` | membro da org | membro da org | membro da org | — |
| `document_templates` | membro da org ou `is_system` | — | — | — |
| `documents` | membro da org | membro da org | membro da org | — |
| `document_versions` | membro da org via documento | membro da org via documento | — | — |

- `organization_id` consistente entre paciente, caso, documento e template.
- Policies usam `app.is_org_member(organization_id)`.
- `document_versions` valida que o documento pertence à organização do usuário.
- Testes de isolamento cruzado obrigatórios.

## 6. API

### Pacientes e consentimentos

| Método | Rota | Descrição |
|---|---|---|
| GET | `/patients?limit=&cursor=` | Lista pacientes ativos da organização |
| POST | `/patients` | Cria paciente mínimo |
| GET | `/patients/{id}` | Detalhe com consentimento ativo e casos |
| PATCH | `/patients/{id}` | Atualiza nome, nascimento, contato |
| POST | `/patients/{id}/consents` | Registra consentimento `document_generation` |
| POST | `/patients/{id}/consents/{consent_id}/revoke` | Revoga consentimento |

### Casos

| Método | Rota | Descrição |
|---|---|---|
| GET | `/cases?patient_id=&limit=&cursor=` | Lista casos |
| POST | `/cases` | Abre caso para paciente com consentimento |
| GET | `/cases/{id}` | Detalhe do caso e documentos |
| PATCH | `/cases/{id}` | Atualiza título |
| POST | `/cases/{id}/close` | Fecha caso |
| POST | `/cases/{id}/reopen` | Reabre caso com auditoria |

### Documentos

| Método | Rota | Descrição |
|---|---|---|
| GET | `/document-templates?document_type=laudo` | Lista templates ativos |
| POST | `/documents` | Cria rascunho + versão 1 |
| GET | `/documents?case_id=` | Lista documentos do caso |
| GET | `/documents/{id}` | Documento + versão atual + histórico resumido |
| PATCH | `/documents/{id}` | Atualiza conteúdo e cria nova versão |
| POST | `/documents/{id}/export?format=docx\|pdf` | Gera e transmite o arquivo |

### Regras de autorização e estado

- Criar/exportar exige `users.crp_number` e `users.crp_uf` preenchidos.
- Criar/exportar exige consentimento ativo `document_generation`.
- Criar documento exige caso `open`; exportar revalida o estado.
- Paciente, caso, template e documento devem pertencer à mesma organização.
- Template precisa estar `active`.
- Conteúdo validado: seções obrigatórias não vazias, limites de tamanho (20 mil caracteres por seção), `place` e `date` válidos.
- Erros: `403` para CRP ausente, `409` para consentimento/caso/template em estado inválido, `404` para recurso de outro tenant.

### Auditoria

`patient.created`, `patient.updated`, `consent.granted`, `consent.revoked`, `case.created`, `case.closed`, `case.reopened`, `document.created`, `document.version_created`, `document.exported`.

## 7. Motor de documentos

- Template DOCX versionado em `apps/api/app/modules/documents/templates/laudo_neuropsicologico_adulto_v1.docx`.
- Seções: identificação, motivo/objetivo, procedimentos e instrumentos, resultados, interpretação, conclusão/considerações, referências (opcional), local/data e bloco de assinatura.
- Cabeçalho/rodapé obrigatório: "DOCUMENTO DEMONSTRATIVO — DADOS SINTÉTICOS — NÃO ASSINADO".
- Instrumentos são texto livre nesta fatia; o catálogo versionado entra no Sprint 3.
- DOCX renderizado com `docxtpl`; PDF com WeasyPrint a partir de um template HTML espelho.
- Contexto único compartilhado entre DOCX e HTML; golden tests comparam o texto extraído dos dois formatos.
- Nome do arquivo: `laudo-{8 primeiros caracteres do id}.docx|pdf`, sem nome do paciente.
- `Content-Disposition: attachment`, `Cache-Control: no-store`.
- Exportação sob demanda; storage privado e URL assinada ficam para o Sprint 4/8.

## 8. Frontend

| Rota | Conteúdo |
|---|---|
| `/app/patients` | Lista, busca simples, estado vazio e ação "Novo paciente" |
| `/app/patients/[id]` | Dados, consentimento (registrar/revogar), casos e atalho para novo caso |
| `/app/cases/[id]` | Dados do caso, documentos e ação "Criar laudo" |
| `/app/documents/new?case_id=` | Formulário do laudo com seções e template demonstrativo |
| `/app/documents/[id]` | Pré-visualização, edição (nova versão) e download DOCX/PDF |

- Navegação autenticada ganha "Pacientes"; casos ficam no contexto do paciente.
- Formulários em PT-BR, validação no cliente e no servidor, `aria-invalid`, `aria-describedby`, `aria-live`.
- Consentimento pendente bloqueia "Criar laudo" com explicação e atalho para registrar.
- Pré-visualização renderizada em React a partir das seções; nunca `dangerouslySetInnerHTML`.
- Estados de carregamento, erro, vazio e sucesso; axe sem violação crítica.
- Nenhuma regra clínica ou de autorização no frontend.

## 9. Testes

### Backend

- Unitários: CRP, consentimento ativo, caso aberto, mesmo tenant, template pinado, schema de conteúdo, hash canônico, contexto do renderer, sanitização de nome de arquivo.
- Integração com PostgreSQL: migration `0007`, RLS das seis tabelas, acesso cruzado `404`, criação/versão/exportação, revogação de consentimento bloqueando exportação.
- Golden files: conteúdo sintético fixo; conferir texto extraído de DOCX e PDF (seções, CRP, aviso).
- Cobertura: 90%+ em consentimento, autorização, tenant e exportação.

### Frontend

- Componentes: formulário de paciente, consentimento, caso, formulário de laudo, preview, downloads e mensagens de erro.
- MSW para API; axe em todos os fluxos.
- Cobertura mínima de 80% no código novo.

### CI

- Job API instala dependências de sistema do WeasyPrint (`libpango`, `libpangocairo`, `libgdk-pixbuf`, fontes DejaVu) no Ubuntu.
- Testes de PDF marcados com `REQUIRE_PDF=1` no CI; localmente podem ser pulados com aviso se o WeasyPrint não estiver operacional no Windows.
- DOCX sempre testado em todos os ambientes.

## 10. Fora de escopo

- Catálogo de instrumentos e resultados corrigidos (Sprint 3).
- Editor Tiptap, diff e restauração (Sprint 5).
- IA assistiva e evidências (Sprint 6).
- Checklist, revisão e aprovação formal (Sprint 7).
- Assinatura, hash de arquivo, storage e entrega (Sprint 8).
- CRUD de templates, múltiplos templates por organização.
- Exclusão/anonimização LGPD, billing, notificações.
- Playwright E2E (planejado para depois da fatia).

## 11. Riscos

- **Template sem validação clínica:** o laudo demonstrativo não substitui curadoria; o aviso e os dados sintéticos são obrigatórios até aprovação de dois profissionais.
- **WeasyPrint no Windows:** exige GTK/Pango; o DOCX é o caminho local garantido e o PDF é validado em CI/staging Linux. Se o teste local de PDF for obrigatório, adicionar container da API neste sprint.
- **Divergência DOCX/PDF:** mitigada por contexto único, template espelho e golden tests de texto.
- **Consentimento provisório:** o modelo registra consentimento, mas evidência documental (termo assinado/upload) entra em sprint futuro com revisão jurídica.
- **Matriz de papéis pendente:** todos os membros ativos podem gerenciar dados clínicos nesta fatia; revisar antes de piloto.
- **PHI em logs/arquivos:** revisar logging, mensagens de erro e nomes de arquivo; nunca logar conteúdo clínico.
- **Migração em staging:** aplicar `0007` com backup e testar downgrade em banco isolado.
- **Conteúdo longo:** limites por seção e tratamento de quebra de página no template.

## 12. Definition of Done

- Demo do critério de saída executada com dados sintéticos.
- Testes, lint, typecheck e build verdes; cobertura dentro dos gates.
- RLS e isolamento entre organizações testados.
- Nenhum segredo ou dado real.
- `docs/API.md`, `docs/DATABASE.md`, `docs/TESTING.md`, `docs/PROGRESS.md` e `docs/ROADMAP.md` atualizados após aprovação.
- Revisão humana antes do merge.

## 13. Roteiro da demo

1. Entrar como owner com CRP e organização ativa.
2. Criar o paciente sintético e registrar consentimento v1.
3. Abrir um caso.
4. Criar o laudo, preencher as seções e salvar.
5. Conferir a pré-visualização e baixar o DOCX.
6. Em staging/CI, baixar o PDF e conferir o aviso de documento demonstrativo.
7. Tentar criar laudo sem consentimento e com caso fechado; confirmar bloqueio.
8. Entrar com usuário de outra organização e confirmar `404`.

## 14. Pontos para aprovação

1. Confirmar o escopo ajustado deste sprint (paciente + consentimento + caso + laudo demonstrativo).
2. Confirmar o laudo neuropsicológico adulto como primeiro documento.
3. Confirmar DOCX como artefato local garantido e PDF validado em CI/staging Linux, sem container da API neste sprint.
4. Confirmar permissão provisória de todos os membros ativos para dados clínicos.
5. Confirmar o template demonstrativo com aviso "não assinado / não validado clinicamente".
