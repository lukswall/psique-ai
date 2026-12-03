# PRD — Psique AI

## 1. Problema

Profissionais de psicologia, especialmente neuropsicólogos, gastam muitas horas organizando dados de avaliação, estruturando laudos e relatórios, formatando documentos e controlando versões. O processo é repetitivo, sujeito a lacunas e difícil de auditar. Ferramentas genéricas de escrita não conhecem as exigências do CFP, não protegem dados sensíveis e não oferecem rastreabilidade clínica.

## 2. Público

| Persona | Dor principal | Valor esperado |
|---|---|---|
| Psicóloga(o) autônoma(o) | Tempo gasto em documentos e medo de erro formal | Produzir mais rápido, com estrutura e checklist |
| Neuropsicóloga(o) | Laudos longos, muitos instrumentos e seções | Organização de resultados e interpretação |
| Clínica pequena | Documentos dispersos e acesso sem controle | Centralização, permissões e auditoria |
| Paciente | Receber documento legível e com sigilo | Entrega segura por link temporário |

## 3. Proposta de valor

Um workspace clínico que transforma dados fornecidos pelo profissional em documentos estruturados, com IA restrita a organização e redação, motor determinístico de templates, revisão obrigatória, assinatura auditável e entrega controlada.

## 4. Escopo do MVP

- Autenticação, organização, papéis e perfil profissional.
- Paciente mínimo, consentimento e caso clínico.
- Catálogo versionado de instrumentos e resultados corrigidos.
- Interpretação clínica autoral.
- Templates para laudo, relatório, parecer, atestado e declaração.
- Editor estruturado, versionamento, diff e checklist.
- IA com evidências, flags de lacuna e revisão humana.
- Assinatura eletrônica simples com hash e auditoria.
- Exportação PDF/DOCX e entrega com autorização.
- LGPD: exportação, exclusão com exceções, retenção e auditoria.
- Scaffold comercial: planos, trial, limites e uso de IA.

## 5. Fora do MVP

Auditoria clínica institucional, gestão de equipe, dashboards de coordenador, revisão institucional, correção automática de testes proprietários, aplicação digital de testes, marketplace de instrumentos, app mobile nativo e portal do paciente.

## 6. Jornada principal

1. Profissional entra na organização.
2. Cria paciente e registra consentimento.
3. Abre caso clínico.
4. Registra instrumentos e resultados corrigidos.
5. Escreve a interpretação.
6. Escolhe template e gera documento.
7. Usa IA para organizar/reescrever, revisando cada sugestão.
8. Aprova a versão.
9. Assina e exporta.
10. Autoriza a entrega e acompanha o recibo.

## 7. Métricas

- Tempo médio de produção de laudo (meta: -30%).
- Percentual de documentos com checklist completo.
- Taxa de aceite de sugestões de IA.
- Documentos entregues sem aprovação: zero.
- Incidentes com dados: zero.
- Custo médio de IA por documento.

## 8. Riscos de produto

- Confiança excessiva na IA.
- Complexidade de templates e variação clínica.
- Exigências regulatórias mal interpretadas.
- Custo de IA acima do preço do plano.
- Baixa adesão por fricção no preenchimento.

## 9. Critérios de sucesso do MVP

- Um profissional consegue produzir, assinar e entregar um laudo sintético de ponta a ponta.
- Todos os eventos sensíveis são auditáveis.
- Nenhum dado real é necessário para demonstrar o fluxo.
- Segurança e LGPD documentadas e testadas.
