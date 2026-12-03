# Segurança e LGPD

## 1. Papéis

| Papel | Escopo |
|---|---|
| `owner` | Organização, membros, cobrança |
| `psychologist` | Conteúdo clínico, documentos, assinatura e entrega |
| `assistant` | Apoio administrativo, sem conteúdo clínico por padrão |
| `platform_admin` | Suporte com break-glass auditado, sem PHI por padrão |

## 2. Identidade

- Supabase Auth com verificação de e-mail, reset e MFA TOTP opcional.
- JWT curto + refresh com rotação e revogação.
- Nenhuma credencial privilegiada no navegador.
- `service_role` restrito ao backend e a tarefas administrativas.

## 3. Autorização

- RBAC + verificação objeto a objeto.
- RLS como defesa em profundidade.
- Backend usa papel autenticado e claims por transação.
- Testes de IDOR e troca de tenant em todos os módulos.

## 4. Dados

- TLS 1.2+.
- Criptografia em repouso no Supabase.
- Buckets privados; URLs assinadas de 60 s.
- Upload com limite, MIME real, extensão e antivírus quando viável.
- Backups criptografados e restore testado.
- Minimização e pseudonimização antes da IA.

## 5. Aplicação

- CSP, HSTS, `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy`.
- CORS restrito.
- CSRF em fluxos com cookie.
- Rate limit em login, IA, exportação e entrega.
- Sanitização de HTML no servidor.
- Validação Zod/Pydantic e queries parametrizadas.
- Idempotência em operações críticas.

## 6. Infraestrutura

- Ambientes separados: local, preview, staging, produção.
- Segredos em cofre/variáveis protegidas.
- Imagens fixadas por digest; dependências com lockfile.
- Menor privilégio para tokens e contas.
- Gitleaks, CodeQL e dependency review (quando habilitados) e Dependabot.

## 7. IA

- DPA, sem treinamento sobre dados, retenção mínima.
- Contexto mínimo e pseudonimizado.
- Sem ferramentas ou execução de ações.
- Schema estrito e checagem de evidências.
- Kill switch e limite de custo.

## 8. LGPD

- Papéis: cliente controlador; Psique AI operador (validar em contrato).
- Bases legais: tutela da saúde e/ou consentimento; obrigação legal para guarda.
- ROPA, RIPD/DPIA, política de retenção, plano de incidentes.
- Direitos: acesso, correção, portabilidade, eliminação, informação e revogação.
- Menores: consentimento do responsável e cuidado reforçado.
- Subprocessadores listados e contratados.
- Transferência internacional documentada.

## 9. Retenção e exclusão

- Documento assinado/entregue: legal hold.
- Exclusão de paciente/caso sem documento assinado: remoção ou anonimização.
- Prazo mínimo de guarda definido com jurídico.
- Exclusão sempre auditada.

## 10. Incidentes

1. Detectar e classificar.
2. Conter e preservar evidências.
3. Avaliar titulares e dados afetados.
4. Comunicar ANPD e titulares quando aplicável.
5. Corrigir e registrar post-mortem.
6. Atualizar threat model e testes.

## 11. Checklist de release

- [ ] Nenhum segredo no diff.
- [ ] Dependências sem crítico/alto aberto.
- [ ] Testes de autorização e RLS verdes.
- [ ] Headers e CORS verificados.
- [ ] Logs sem PHI.
- [ ] Backup e restore validados quando aplicável.
- [ ] Documentação e ADRs atualizados.
