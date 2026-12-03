# Pipeline de IA

## 1. Princípios

1. A IA assiste; o profissional decide.
2. Nenhum dado clínico é inventado.
3. Toda claim precisa de evidência ou marcação explícita de lacuna.
4. A saída é não confiável até revisão humana.
5. O provedor é substituível.
6. Privacidade e custo são requisitos de arquitetura.

## 2. Pipeline

```mermaid
sequenceDiagram
  participant U as Psicólogo
  participant W as Web
  participant A as API
  participant G as AI Gateway
  participant L as LLM
  U->>W: solicita sugestão
  W->>A: POST /ai/suggestions
  A->>A: valida tenant, permissão e estado
  A->>A: monta contexto mínimo + pseudonimiza
  A->>G: prompt versionado + schema
  G->>L: chamada com timeout e limite
  L-->>G: resposta
  G-->>A: JSON validado
  A->>A: checa evidências e filtros clínicos
  A-->>W: sugestão + flags + diff
  W-->>U: revisão humana obrigatória
```

## 3. Contexto

O contexto contém apenas o necessário:

- tipo de documento e seção;
- resultados corrigidos fornecidos pelo profissional;
- interpretação autoral;
- trechos do caso estritamente relevantes;
- schema de saída.

Nomes, contatos, CPF e endereço são pseudonimizados. O mapeamento reverso, quando necessário, fica apenas no servidor.

## 4. Prompts

- Versionados em código e registrados em `ai_runs.prompt_version`.
- System prompt fixo com política clínica e vedações.
- Texto clínico delimitado como dado, nunca como instrução.
- Sem ferramentas, sem acesso a banco, sem execução de ações.
- Temperatura baixa; limite de tokens por tarefa.

## 5. Saída estruturada

```json
{
  "section": "resultados",
  "text": "...",
  "claims": [
    {
      "text": "...",
      "evidence_ids": ["result-123"],
      "confidence": "high",
      "kind": "observation"
    }
  ],
  "missing_data": ["..."],
  "warnings": ["..."]
}
```

A API rejeita saída fora do schema, claims sem evidência em campos clínicos e conteúdo proibido.

## 6. Guardrails

- Sem diagnóstico, CID/DSM, prescrição ou classificação automática.
- Sem resultado, sintoma ou referência inventados.
- Separação entre observação, hipótese e conclusão.
- Recusa quando faltam dados; pede complemento.
- Prompt injection tratado como dado hostil.
- Kill switch por organização e global.
- Limite de custo e circuit breaker.

## 7. Avaliação

- Conjunto dourado sintético por tipo de documento.
- Rubrica: fidelidade, evidência, lacunas, tom, schema, ausência de alucinação.
- Regressão obrigatória em mudança de prompt/modelo.
- Métricas: aceite, distância de edição, tempo economizado, custo.

## 8. Privacidade

- DPA com provedor; sem treinamento sobre dados.
- Retenção mínima/zero quando disponível.
- Preferência por região Brasil/UE.
- Logs sem PHI; apenas IDs, hashes, tokens, latência e custo.
- Nenhuma chamada paga em testes.

## 9. Falhas

| Falha | Comportamento |
|---|---|
| Provider indisponível | Retry com backoff; degradar para modo manual |
| Saída inválida | Uma tentativa de reparo; depois erro claro |
| Custo acima do limite | Bloquear e avisar |
| Suspeita de vazamento | Kill switch e incidente |
| Contexto insuficiente | Recusar e listar lacunas |
