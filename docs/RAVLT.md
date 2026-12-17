# RAVLT — regras de correção

Documento técnico da correção automática do **Teste de Aprendizagem Auditivo-Verbal de Rey (RAVLT)** no Psique AI. A implementação é determinística e versionada. Nenhum resultado é estimado, interpolado ou inventado.

## Origem e rastreabilidade

- Especificação funcional: PDF `RAVLT_especificacao_tecnica_correcao.pdf` fornecido pelo projeto.
- Tabelas normativas extraídas localmente da planilha licenciada `RAVLT.xlsx`.
- A planilha de origem, o JSON extraído e o script extrator **não são versionados** e ficam fora do repositório (bloqueados pelo `.gitignore`).
- SHA-256 da planilha de origem: `0390B74F2A73F31361C138B3F0FED4F5937D70AD3E2A9C0C2F9B7CE480B9F11B`.
- Arquivo local esperado (não versionado): `apps/api/app/modules/assessments/data/ravlt_norms.json`.
- Versão normativa: `ravlt-planilha-2026-12-14`.
- Checksum canônico do JSON: `e137081bc70ad029250ef01d05e13dffcadee659c6c0a1ae67a85b46c9eace05`.
- Conteúdo: 12 faixas etárias, 14 indicadores por faixa, 168 tabelas normativas.
- O carregador `ravlt_norms.py` valida esquema, ordem dos indicadores, faixas contíguas e checksum antes de qualquer cálculo.
- Cada correção salva a faixa etária, a versão normativa, a origem, o checksum e os indicadores usados.

## Entradas

- A1, A2, A3, A4, A5, B1, A6 e A7: inteiros de 0 a 15.
- R: inteiro de −50 a 15, transcrito manualmente da planilha licenciada.
- Acertos de reconhecimento: inteiro opcional de 0 a 50, apenas como referência. **Não** é aplicada a regra `acertos − 35`.
- Data da aplicação e data de nascimento definem a idade em anos completos.
- Idade mínima: 6 anos completos na data da aplicação.
- Faixa `80+` é aberta e exibe aviso para confirmar o limite superior no manual licenciado.

## Fórmulas

| Indicador | Fórmula |
|---|---|
| Total | A1 + A2 + A3 + A4 + A5 |
| ALT | Total − 5 × A1 |
| VE | A7 ÷ A6 |
| IP | B1 ÷ A1 |
| IR | A6 ÷ A5 |

- Total, ALT, VE, IP e IR são recalculados no backend; não são aceitos como entrada.
- Quando o denominador é zero, o indicador fica com status `not_calculable`, sem percentil e sem classificação.
- O escore principal (`primary_score`) é o Total, no intervalo de 0 a 75, com rótulo `Total (A1-A5)`.

## Siglas e função cognitiva

Nomes completos e função cognitiva reproduzidos da planilha licenciada (colunas A e F). Os rótulos são iguais nas 12 abas; as tabelas normativas e as séries Esperado/Mínimo do gráfico são próprias de cada faixa etária.

| Sigla | Nome completo (coluna A) | Função cognitiva (coluna F) |
|---|---|---|
| A1–A5 | A1, A2, A3, A4, A5 | Memória episódica verbal |
| B1 | B1 | Lista de interferência (distrator) |
| A6 | A6 | Memória episódica — evocação após interferência (retenção) |
| A7 | A7 | Memória episódica — evocação tardia após 20 min (armazenamento) |
| R | R | Memória episódica de reconhecimento após 20 min |
| Total | Escore total | Memória episódica imediata |
| ALT | Aprendizagem ao longo das tentativas | Capacidade de reter e recuperar conteúdo |
| VE | Velocidade de esquecimento | Quanto conteúdo se mantém entre A6 e A7 |
| IP | Interferência proativa | Influência do conteúdo anterior sobre o novo |
| IR | Interferência retroativa | Influência do novo conteúdo sobre o anterior |

- `RavltIndicatorResult` expõe `full_name` (nome completo, quando existe na planilha) e `cognitive_function`.
- Correções RAVLT salvas antes destes campos recebem os rótulos na leitura (`fill_descriptive_metadata`), sem alterar o conteúdo persistido nem o hash SHA-256.
- O assistente e o detalhe exibem o nome completo junto à sigla e a coluna "Função cognitiva" na tabela de indicadores.

## Consulta normativa

- A consulta reproduz o `VLOOKUP`/`PROCV` aproximado da planilha usando busca binária “maior limite inferior ≤ escore”, sobre a ordem original das linhas.
- A busca binária foi validada contra os valores em cache das 168 tabelas extraídas (168/168 amostras). A varredura linear não reproduz a planilha em casos com limites fora de ordem, como `41-50 VE` para escore 1.
- Não há interpolação.
- Escore abaixo do primeiro limite: `norm_unavailable`, sem percentil (equivale ao `#N/A` do Excel).
- Escore acima do maior limite numérico: retorna o percentil da última linha numérica da tabela, como o `PROCV` aproximado do Excel (ex.: `>95`). Linha final com célula vazia permanece `norm_unavailable`.
- Linha encontrada com célula de percentil vazia: `norm_unavailable`, sem percentil.
- Rótulo de percentil sem correspondência na classificação auxiliar: o rótulo é preservado, a classificação fica nula e uma observação é registrada. Exemplo: `75-95`.
- `status = ok` indica que a consulta encontrou um percentil; a classificação pode ser nula quando o rótulo não está na tabela auxiliar.

### Classificação auxiliar

| Percentil | Classificação |
|---|---|
| `<5` | Inferior |
| `5`, `>5/<25`, `25` | Médio inferior |
| `>25/<50`, `50`, `>50/<75` | Médio |
| `75`, `>75/<95` | Médio superior |
| `95`, `>95` | Superior |

## Particularidades preservadas da planilha

A consulta reproduz a planilha, inclusive divergências conhecidas. Não são corrigidas silenciosamente.

- `18-20 ALT` e `31-40 ALT`: valor `27` após `29` (fora de ordem).
- `41-50 VE`, `51-60 VE` e `61-70 VE`: valor `0.98` após `1.0` (fora de ordem).
- `61-70 ALT`: sequência `6 → 5`.
- `31-40 IR`: limite `0.92` duplicado, com o mesmo percentil nas duas linhas.
- `80+ ALT`: limite `12.0` duplicado, com o mesmo percentil nas duas linhas.
- `75-95`: rótulo presente em `15-17 A5`, `15-17 R` e `18-20 R`, sem classificação auxiliar validada.
- `12-14 R`: ausência de 50 e sequência `13/14/15 → 95`.
- Células vazias: `61-70 A1`, `61-70 B1`, `80+ A3` e `15-17 A5`.

Essas ocorrências são sinalizadas nos metadados das tabelas e geram aviso estrutural na correção. Antes de produção, devem ser conferidas no manual licenciado.

## Gráfico

- A curva de aprendizagem exibe A1, A2, A3, A4, A5, B1, A6, A7 e R.
- As séries **Esperado (P50)** e **Mínimo (P25)** são reproduzidas da planilha por faixa etária, apenas como referência. A tabela e o CSV incluem também ALT, VE, IP e IR com as referências da faixa.
- O gráfico é um SVG autocontido (`id="ravlt-chart"`) com fundo branco explícito, cores em hexadecimal, título, paciente, data, faixa etária, legenda interna, valores obtidos sobre os pontos e nota de rodapé.
- O gráfico tem tabela equivalente com os valores obtidos, esperados e mínimos.
- O gráfico e as séries não substituem avaliação clínica, não geram diagnóstico e não classificam o paciente.

## Exportação

No detalhe da correção RAVLT, os botões **Baixar gráfico (PNG)** e **Baixar dados (CSV)** geram os arquivos localmente no navegador, sem envio a terceiros.

- **Gráfico (PNG)**: o SVG autocontido é clonado com `xmlns`, rasterizado em canvas com fundo branco e exportado em escala 2× (`toBlob("image/png")`).
- **Dados (CSV)**: UTF-8 com BOM, separador `;` e quebras CRLF. Inclui metadados (paciente, data, idade, faixa, versão, fonte e checksums), entradas, indicadores com nome completo, função cognitiva, situação e observação, curva de referência da faixa etária (13 séries), avisos e interpretação.
- Nome dos arquivos: `ravlt-<paciente-em-slug>-<data-da-aplicação>.<extensão>`.
- A exportação é somente leitura: não altera a correção, não assina, não aprova e não entrega documentos. O CSV e o PNG mantêm o caráter de referência e conferência profissional.

## Limites

- O material normativo é proprietário. O uso em produção exige licença e conferência por profissional habilitado.
- A planilha de origem, o JSON normativo e o script de extração ficam somente no ambiente local/privado e nunca devem ser publicados no Git.
- A correção não assina, não aprova, não entrega documentos e não substitui a interpretação do profissional.
- A validação de paridade com a planilha usa amostras sintéticas; casos adicionais devem ser incorporados antes de produção.
- A versão das tabelas é fixa no arquivo local não versionado. Cada ambiente que executar o RAVLT deve fornecer o arquivo gerado a partir do material licenciado; qualquer atualização exige novo checksum, revisão clínica e nova versão normativa.

## Arquivos principais

- `apps/api/app/modules/assessments/constants.py`
- `apps/api/app/modules/assessments/ravlt_norms.py`
- `apps/api/app/modules/assessments/scoring.py`
- `apps/api/app/modules/assessments/schemas.py`
- `apps/api/app/modules/assessments/service.py`
- `apps/api/app/modules/assessments/data/ravlt_norms.json` (local, não versionado)
- `apps/api/scripts/extract_ravlt_norms.py` (local, não versionado)
- `apps/api/alembic/versions/0010_ravlt.py`
- `apps/web/src/components/app/ravlt-form.tsx`
- `apps/web/src/components/app/ravlt-export-buttons.tsx`
- `apps/web/src/lib/assessment-export.ts`
- `apps/web/src/app/app/assessments/ravlt/new/page.tsx`
- `apps/web/src/app/app/assessments/[id]/page.tsx`
