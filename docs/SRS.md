# SRS — Especificação de Requisitos

## 1. Requisitos funcionais

| ID | Requisito | Prioridade | Critério de aceite |
|---|---|---|---|
| FR-01 | Cadastro, login, verificação de e-mail, recuperação de senha e MFA opcional | Must | Sessão só é criada após verificação; revogação funciona |
| FR-02 | Organização com convite e papéis | Must | Membro só acessa a própria organização |
| FR-03 | Perfil profissional com CRP | Must | Documento não é emitido sem CRP |
| FR-04 | Paciente mínimo e consentimento | Must | Paciente sem consentimento não gera documento |
| FR-05 | Caso clínico com status | Must | Caso fechado exige reabertura auditada |
| FR-06 | Catálogo de instrumentos versionado | Must | Versão usada é imutável |
| FR-07 | Resultados corrigidos manuais | Must | Fora da faixa exige justificativa |
| FR-08 | Interpretação clínica autoral | Must | IA não altera sem revisão explícita |
| FR-09 | Templates por tipo de documento | Must | Template e versão ficam pinados |
| FR-10 | Editor estruturado com Tiptap | Must | HTML sanitizado no servidor |
| FR-11 | Assistente de IA com evidências | Must | Toda sugestão é diff revisável |
| FR-12 | Checklist de lacunas e inconsistências | Must | Pendência crítica bloqueia aprovação |
| FR-13 | Versionamento, diff e restauração | Must | Versão tem autor, data e hash |
| FR-14 | Revisão e aprovação | Must | Aprovação registra versão exata |
| FR-15 | Assinatura eletrônica com auditoria | Must | Nova versão invalida assinatura |
| FR-16 | Exportação PDF e DOCX | Must | Golden files garantem determinismo |
| FR-17 | Entrega com autorização e recibo | Must | Sem aprovação, assinatura e autorização não entrega |
| FR-18 | Auditoria append-only | Must | Eventos não podem ser editados pela aplicação |
| FR-19 | Direitos LGPD | Must | Exclusão respeita legal hold |
| FR-20 | Planos, trial e limites | Should | Limite bloqueia nova chamada com mensagem |
| FR-21 | Painel administrativo mínimo | Should | Acesso auditado e sem PHI por padrão |
| FR-22 | Notificações sem PHI | Should | Corpo do e-mail não contém dado clínico |

## 2. Requisitos não funcionais

| ID | Requisito | Meta |
|---|---|---|
| NFR-01 | Autorização no backend e RLS | 100% dos endpoints |
| NFR-02 | Desempenho de API | p95 ≤ 500 ms leitura; ≤ 2 s escrita |
| NFR-03 | Desempenho de IA | ≤ 5 s primeiro token; ≤ 60 s conclusão |
| NFR-04 | Exportação | ≤ 30 s para 40 páginas |
| NFR-05 | Disponibilidade | 99,5% MVP; 99,9% produção madura |
| NFR-06 | RPO/RTO | 24 h/4 h MVP; 1 h/1 h produção |
| NFR-07 | Acessibilidade | WCAG 2.1 AA |
| NFR-08 | Cobertura | 80% novo; 90% regras críticas |
| NFR-09 | Observabilidade | Request ID em 100% das requisições |
| NFR-10 | Portabilidade | Docker + PostgreSQL padrão |

## 3. Casos de uso

### UC-01 — Produzir laudo
Ator: psicólogo. Pré-condição: paciente com consentimento e caso aberto. Fluxo: registrar resultados, escrever interpretação, escolher template, revisar sugestões, aprovar, assinar, exportar e entregar.

### UC-02 — Revisar sugestão de IA
Ator: psicólogo. Fluxo: solicitar sugestão, comparar diff, aceitar/editar/rejeitar, registrar decisão.

### UC-03 — Entregar documento
Ator: psicólogo. Pré-condição: documento aprovado e assinado. Fluxo: informar destinatário, autorizar, gerar link temporário, registrar recibo.

### UC-04 — Exercer direito LGPD
Ator: titular ou profissional. Fluxo: solicitar exportação/exclusão, validar identidade, aplicar exceções legais, registrar auditoria.

## 4. Regras de negócio

- RN-01: a IA nunca assina, aprova ou entrega.
- RN-02: documento sem evidência em claim clínica é bloqueado ou marcado.
- RN-03: alteração após assinatura exige nova versão e nova assinatura.
- RN-04: exclusão de documento sob guarda legal é bloqueada com justificativa.
- RN-05: toda ação sensível gera evento de auditoria.

## 5. Rastreabilidade

Cada requisito deve ter teste automatizado ou checklist manual documentado em `TESTING.md` e `PROGRESS.md`.
