---
status: partial
phase: 14-oauth-e-ciclo-de-vida-da-conex-o
source: 14-VERIFICATION.md
started: 2026-11-19T17:12:53Z
updated: 2026-11-19T17:20:00Z
---

## Current Test

[testing paused — 7 items outstanding]

## Tests

### 1. Operar o switch de integração e confirmar o status renderizado
expected: O switch alterna a integração on/off via `sharepoint_set_enabled`, o badge reflete o enum do backend, o estado persiste após recarregar e o controle é operável por teclado com alvo de 44×44px.
result: skipped
reason: Deferred by user; manual browser UAT not performed in this execution.

### 2. Recarregar `/settings` e inspecionar a URL após conectar
expected: O status permanece estável e nenhum `code`, `state`, token, segredo ou e-mail aparece na URL ou fragmento; o retorno é exatamente `/settings`.
result: skipped
reason: Requires a live Microsoft OAuth round-trip, explicitly deferred by the user.

### 3. Desconectar uma conta conectada e confirmar o diálogo
expected: O estado muda para `disconnected`, documentos já sincronizados permanecem e falha de revogação não expõe detalhes sensíveis.
result: skipped
reason: Requires a connected Microsoft account; explicitly deferred by the user.

### 4. Simular erro no endpoint de status
expected: O botão `Recarregar status da conexão` aparece e o fallback neutro `Status indisponível` é exibido, sem inferir status positivo.
result: skipped
reason: Visual error-state check deferred by the user.

### 5. Auditar armazenamento do DevTools e URL após o fluxo
expected: Nenhum token, cache MSAL, `code`, `state`, nonce ou client secret aparece em `localStorage`, `sessionStorage`, IndexedDB, cookies ou URL.
result: skipped
reason: Live browser credential-absence check deferred by the user.

### 6. Executar uma autenticação Microsoft real e registrar o redirect URI exato no Azure
expected: O usuário é levado à página oficial da Microsoft, consent e retorna via `form_post` para `https://southamerica-east1-podsadministrator.cloudfunctions.net/sharepoint_oauth_callback`, chegando a `/settings` com a conta vinculada ao UID Firebase e sem digitar ou colar credenciais.
result: skipped
reason: Requires real Microsoft/Azure credentials and portal access; no real credentials used in Phase 14 by explicit directive.

### 7. Verificar o deploy da política TTL do Firestore
expected: O field override TTL em `sharepointOAuthTransactions.expiresAt` está ativo e transações expiradas são removidas automaticamente; `OAUTH_TRANSACTION_TTL_SECONDS` permanece `600`.
result: skipped
reason: Deployment-state check; emulator-gated test was skipped because `FIRESTORE_EMULATOR_HOST` is not configured.

## Summary

total: 7
passed: 0
issues: 0
pending: 0
skipped: 7
blocked: 0

## Gaps

Nenhum gap de código. Todos os itens acima são verificações manuais, de deploy ou credenciais reais, adiadas por decisão do usuário.
