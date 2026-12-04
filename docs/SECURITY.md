# Segurança e LGPD

## 1. Papéis

| Papel | Escopo |
|---|---|
| `owner` | Organização, membros, convites e cobrança; único por organização |
| `admin` | Organização, membros e convites |
| `psychologist` | Conteúdo clínico, documentos, assinatura e entrega |

Papéis futuros (`assistant`, `platform_admin`) ainda não existem no banco. O `owner` não pode ser removido nem rebaixado por update; a transferência de propriedade fica para sprint futura.

## 2. Identidade

- Supabase Auth com verificação de e-mail, reset e MFA TOTP opcional.
- JWT curto + refresh com rotação e revogação.
- API valida JWT via JWKS (`ES256`/`RS256`), issuer e audience; nenhum JWT secret é armazenado.
- Frontend usa `@supabase/ssr` com cookies `HttpOnly`/`Secure` conforme configuração do Supabase.
- Nenhuma credencial privilegiada no navegador.
- `service_role` restrito ao backend e usado apenas para gerar links de convite.
- Convites usam a Admin API `generateLink`; em produção o link não é retornado ao cliente.

## 3. Autorização

- RBAC + verificação objeto a objeto.
- RLS como defesa em profundidade.
- Backend usa papel autenticado e claims por transação (`SET LOCAL ROLE authenticated` + `request.jwt.claims`).
- Funções `security definer` limitam o acesso a `is_org_member`, `is_org_admin`, `shares_org_with`, `create_organization`, `accept_invite` e `has_pending_invite`.
- Convites validam e-mail, expiração, revogação e aceite único.
- Testes de IDOR e troca de tenant cobrem organizações, membros, convites e auditoria.

## 4. Dados

- TLS 1.2+.
- Criptografia em repouso no Supabase.
- Buckets privados; URLs assinadas de 60 s.
- Upload com limite, MIME real, extensão e antivírus quando viável.
- Backups criptografados e restore testado.
- Minimização e pseudonimização antes da IA.

## 5. Aplicação

- CSP, HSTS, `X-Content-Type-Options`, `X-Frame-Options: DENY`, `Referrer-Policy`.
- CSP do frontend inclui apenas a API e o projeto Supabase configurados.
- `proxy.ts` renova a sessão e protege `/app` e `/onboarding`; rotas de autenticação redirecionam usuário logado.
- CORS restrito.
- CSRF em fluxos com cookie.
- Rate limit em login, IA, exportação e entrega.
- Sanitização de HTML no servidor.
- Validação Zod/Pydantic e queries parametrizadas.
- Idempotência em operações críticas.

### Sprint 1 — controles implementados

- Cadastro, login, recuperação e redefinição de senha via Supabase Auth.
- Onboarding exige CRP antes de criar a organização.
- Convites com papéis `admin` e `psychologist`, expiração de 7 dias e revogação.
- Convite pendente visível no app do convidado.
- Auditoria de criação de organização, convite criado/revogado/aceito, mudança de papel, remoção de membro e atualização de organização.
- Testes de RLS com dois usuários sintéticos e acesso cruzado.
- Nenhum dado clínico é coletado no Sprint 1.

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
