# Backlog

## Épicos

| ID | Épico | Prioridade |
|---|---|---|
| E-01 | Fundação e DevOps | Must |
| E-02 | Identidade e tenancy | Must |
| E-03 | Pacientes e casos | Must |
| E-04 | Instrumentos e resultados | Must |
| E-05 | Documentos e templates | Must |
| E-06 | IA assistiva | Must |
| E-07 | Revisão e aprovação | Must |
| E-08 | Assinatura e entrega | Must |
| E-09 | LGPD e auditoria | Must |
| E-10 | Billing e limites | Should |
| E-11 | Design system e acessibilidade | Must |
| E-12 | Validação clínica | Must |

## Histórias iniciais

### E-01
- Configurar CI web/API.
- Configurar Sonar e quality gate.
- Configurar Sentry.
- Documentar ambientes e segredos.

### E-02
- Criar organização no primeiro login.
- Convidar membro com papel.
- Aplicar RLS e testar isolamento.
- Exigir CRP para emitir documento.

### E-03
- Cadastrar paciente mínimo.
- Registrar consentimento versionado.
- Criar e fechar caso com auditoria.

### E-04
- Cadastrar instrumento e versão.
- Registrar resultado corrigido com validação.
- Sinalizar resultado fora da faixa.

### E-05
- Criar template por tipo.
- Gerar DOCX e PDF determinísticos.
- Versionar documento e comparar versões.

### E-06
- Solicitar sugestão por seção.
- Exibir diff e evidências.
- Registrar aceite/rejeição.
- Rodar evals de regressão.

### E-07
- Checklist de seções e lacunas.
- Bloquear aprovação com pendência crítica.
- Registrar aprovação da versão exata.

### E-08
- Assinar versão com hash.
- Invalidar assinatura após alteração.
- Entregar com autorização e recibo.

### E-09
- Exportar dados do titular.
- Excluir com exceções legais.
- Auditar acessos e ações sensíveis.

### E-10
- Criar planos e trial.
- Medir uso de IA.
- Bloquear limites com mensagem clara.

## Priorização

Must antes de Should. Nenhuma história clínica avança sem critério de aceite, teste e revisão de segurança.
