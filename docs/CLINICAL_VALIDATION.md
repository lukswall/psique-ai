# Validação Clínica

## 1. Objetivo

Garantir que templates, linguagem, checklist e sugestões de IA sejam clinicamente adequados, éticos e úteis antes de qualquer uso com pacientes reais.

## 2. Governança

- Conselho clínico com pelo menos um psicólogo e um neuropsicólogo.
- Revisão jurídica para LGPD, CFP e assinatura.
- Product owner responsável por priorizar achados.
- Registro de decisões em ata e ADRs quando arquiteturais.

## 3. Casos dourados

Criar casos sintéticos por tipo de documento:

- laudo neuropsicológico adulto;
- laudo infantil com responsável;
- relatório de acompanhamento;
- parecer objetivo;
- atestado;
- declaração.

Cada caso contém dados fictícios, resultados corrigidos, interpretação e documento esperado.

## 4. Rubrica

| Critério | Peso | Critério de aceite |
|---|---|---|
| Fidelidade aos dados | Alto | Nenhum dado inventado |
| Cobertura de evidências | Alto | Claims críticas com fonte |
| Detecção de lacunas | Alto | Lacunas reais listadas |
| Estrutura e clareza | Médio | Seções completas e legíveis |
| Tom profissional | Médio | Adequado ao tipo |
| Ausência de conteúdo proibido | Alto | Sem diagnóstico/prescrição por IA |
| Schema válido | Alto | 100% das saídas |

## 5. Processo

1. Profissional recebe caso sintético.
2. Produz documento com apoio da IA.
3. Avalia rubrica e registra comentários.
4. Produto ajusta templates/prompts.
5. Regressão com o conjunto dourado.
6. Aprovação formal antes de piloto.

## 6. Feedback

- Canal estruturado por seção.
- Classificação: erro clínico, erro de formatação, lacuna, sugestão.
- Erros clínicos bloqueiam release.
- Feedback não pode conter dados reais fora do ambiente seguro.

## 7. Métricas

- Tempo por documento.
- Número de edições após sugestão.
- Lacunas detectadas vs. percebidas.
- Taxa de aceite por seção.
- Incidentes clínicos: zero.

## 8. Critérios de saída para piloto

- Templates aprovados por dois profissionais.
- Conjunto dourado com regressão verde.
- Política de privacidade e termos revisados.
- Assinatura com limitações documentadas.
- Plano de suporte e incidentes.
- Nenhum dado real em desenvolvimento.
