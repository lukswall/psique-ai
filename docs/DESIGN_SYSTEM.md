# Design System

## 1. Princípios

- Clareza clínica acima de decoração.
- Hierarquia previsível e leitura confortável.
- Acessibilidade WCAG 2.1 AA.
- Estados explícitos: carregando, vazio, erro, sucesso.
- Nenhuma ação destrutiva sem confirmação.
- IA sempre identificada e revisável.

## 2. Tokens

- Cores semânticas: `background`, `foreground`, `primary`, `muted`, `destructive`, `border`, `ring`.
- Tipografia: Geist Sans para UI; Geist Mono para dados técnicos.
- Raio: `--radius` (0.625rem) e variações.
- Espaçamento em múltiplos de 4 px.
- Sombras discretas; foco visível em todos os controles.

## 3. Componentes base

- Button, Card, Badge, Input, Label, Textarea, Select.
- Dialog, Sheet, Tooltip, Dropdown (Radix).
- Tabs, Accordion, Table, Pagination.
- Toast e Alert para feedback.
- Editor Tiptap com toolbar acessível.
- Diff viewer para sugestões de IA.

## 4. Padrões clínicos

- Documento sempre mostra status: rascunho, em revisão, aprovado, assinado, entregue.
- Sugestão de IA aparece como proposta, nunca aplicada automaticamente.
- Evidências são links para resultados/interpretações.
- Lacunas críticas bloqueiam aprovação com explicação.
- Assinatura exibe método, hash e limitações.
- Entrega exige confirmação de destinatário.

## 5. Acessibilidade

- Contraste mínimo 4.5:1.
- Navegação por teclado e foco visível.
- Labels associados a inputs.
- Mensagens de erro próximas ao campo.
- `aria-live` para feedback assíncrono.
- axe-core sem violações críticas no CI.

## 6. Conteúdo

- Português do Brasil.
- Frases curtas e objetivas.
- Evitar jargão técnico desnecessário.
- Nunca prometer diagnóstico ou precisão clínica.
- Explicitar limites da IA.

## 7. Storybook

- Stories por componente e estado.
- Documentação de uso e acessibilidade.
- Revisão visual em PR.
- Testes de interação quando necessário.

## 8. Implementação

- Tailwind + shadcn/ui com Radix.
- Componentes em `apps/web/src/components/ui`.
- Tokens em `globals.css`.
- Variantes com `class-variance-authority`.
- Sem CSS ad hoc fora do sistema.
