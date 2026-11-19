---
phase: 14-oauth-e-ciclo-de-vida-da-conex-o
verified: 2026-11-19T17:12:53Z
status: human_needed
score: 12/14 must-haves verified
covered_files:
  - ".env.example"
  - ".planning/REQUIREMENTS.md"
  - ".planning/ROADMAP.md"
  - ".planning/phases/14-oauth-e-ciclo-de-vida-da-conex-o/.continue-here.md"
  - ".planning/phases/14-oauth-e-ciclo-de-vida-da-conex-o/14-01-PLAN.md"
  - ".planning/phases/14-oauth-e-ciclo-de-vida-da-conex-o/14-01-SUMMARY.md"
  - ".planning/phases/14-oauth-e-ciclo-de-vida-da-conex-o/14-02-PLAN.md"
  - ".planning/phases/14-oauth-e-ciclo-de-vida-da-conex-o/14-02-SUMMARY.md"
  - ".planning/phases/14-oauth-e-ciclo-de-vida-da-conex-o/14-03-PLAN.md"
  - ".planning/phases/14-oauth-e-ciclo-de-vida-da-conex-o/14-03-SUMMARY.md"
  - ".planning/phases/14-oauth-e-ciclo-de-vida-da-conex-o/14-04-PLAN.md"
  - ".planning/phases/14-oauth-e-ciclo-de-vida-da-conex-o/14-04-SUMMARY.md"
  - ".planning/phases/14-oauth-e-ciclo-de-vida-da-conex-o/14-05-PLAN.md"
  - ".planning/phases/14-oauth-e-ciclo-de-vida-da-conex-o/14-05-SUMMARY.md"
  - ".planning/phases/14-oauth-e-ciclo-de-vida-da-conex-o/14-CONTEXT.md"
  - ".planning/phases/14-oauth-e-ciclo-de-vida-da-conex-o/14-RESEARCH.md"
  - ".planning/phases/14-oauth-e-ciclo-de-vida-da-conex-o/14-REVIEW-FIX.md"
  - ".planning/phases/14-oauth-e-ciclo-de-vida-da-conex-o/14-REVIEW.md"
  - ".planning/phases/14-oauth-e-ciclo-de-vida-da-conex-o/14-SECURITY.md"
  - ".planning/phases/14-oauth-e-ciclo-de-vida-da-conex-o/14-UI-REVIEW.md"
  - ".planning/phases/14-oauth-e-ciclo-de-vida-da-conex-o/14-UI-SPEC.md"
  - ".planning/phases/14-oauth-e-ciclo-de-vida-da-conex-o/14-VALIDATION.md"
  - ".planning/phases/14-oauth-e-ciclo-de-vida-da-conex-o/deferred-items.md"
  - "apis/sharepoint-functions/config.py"
  - "apis/sharepoint-functions/graph_client.py"
  - "apis/sharepoint-functions/main.py"
  - "apis/sharepoint-functions/msal_client.py"
  - "apis/sharepoint-functions/oauth.py"
  - "apis/sharepoint-functions/requirements.txt"
  - "apis/sharepoint-functions/tests/conftest.py"
  - "apis/sharepoint-functions/tests/test_config_secrets.py"
  - "apis/sharepoint-functions/tests/test_connection_status.py"
  - "apis/sharepoint-functions/tests/test_disconnect.py"
  - "apis/sharepoint-functions/tests/test_endpoint_guards.py"
  - "apis/sharepoint-functions/tests/test_firestore_rules.py"
  - "apis/sharepoint-functions/tests/test_msal_client.py"
  - "apis/sharepoint-functions/tests/test_no_temp_persistence.py"
  - "apis/sharepoint-functions/tests/test_oauth_callback.py"
  - "apis/sharepoint-functions/tests/test_oauth_transaction.py"
  - "apis/sharepoint-functions/tests/test_set_enabled.py"
  - "apps/web/src/components/IntegrationsSection.tsx"
  - "apps/web/src/components/SettingsModal.tsx"
  - "apps/web/src/services/sharepointApi.ts"
  - "apps/web/src/vite-env.d.ts"
  - "firestore.indexes.json"
covered_digest: "v1:sha256:e0c001f66dfeedd4f0dc0562a5e9d3e9620ea0c97925cf3dfefcaa0435d39fba"
behavior_unverified: 2
overrides_applied: 0
behavior_unverified_items:
  - truth: "SC1 / 14-01 truth 1 — Usuário encontra o card Microsoft SharePoint em Configurações → Integrações e consegue ativar/desativar a integração."
    test: "Open /settings → Integrações as an authenticated test user, toggle the Microsoft SharePoint switch off and on, reload, and confirm the persisted state follows the toggle."
    expected: "The switch is operable by mouse and keyboard, calls the authenticated sharepoint_set_enabled endpoint, reloads status, and the enabled/disabled state persists after reload with no sensitive URL parameters."
    why_human: "Backend enable/disable transition is covered by test_set_enabled.py and the handler is wired, but no frontend test suite exists to exercise the click → API → status-reload transition; visual/keyboard behavior cannot be observed by grep."
  - truth: "14-05 truth 5 — A UI cobre carregamento, erro, disabled, disconnected, connected, syncing e problems com rótulos aprovados e acessibilidade."
    test: "Visually inspect all seven card states in the browser, including keyboard focus order, 44×44 switch touch target, badge text-bearing status, and the reconnect CTA label."
    expected: "All states render the contracted labels (Reconectar conta Microsoft on problems), decorative icons are aria-hidden, switch is keyboard-operable with a 44×44 target, status is text-bearing, and no positive status is inferred."
    why_human: "Code-level assertions confirm strings/classes, but visual contrast, focus placement and touch-target size require a browser; no frontend tests exist."
human_verification:
  - test: "Operate the Microsoft SharePoint switch and confirm status rendering (SC1, 14-05 human-check #1)."
    expected: "Switch toggles integration on/off via sharepoint_set_enabled, status badge reflects the enum from the backend, and the switch is keyboard-operable with a 44×44 target."
    why_human: "No frontend test suite exercises the UI click → API → reload transition; visual and keyboard behavior needs a browser."
  - test: "Reload /settings and inspect the URL after connecting (14-05 human-check #2)."
    expected: "Displayed status is unchanged and no code, state, token, secret or email appears in the URL or fragment; return path is exactly /settings."
    why_human: "Backend redirect is asserted by tests, but browser URL state after the live round-trip requires human observation."
  - test: "Disconnect a connected account and confirm the dialog (14-05 human-check #3)."
    expected: "State becomes disconnected, already-synced documents remain, and revocation failure (if any) is not surfaced with sensitive details."
    why_human: "Backend disconnect is covered by tests; document preservation and dialog UX are visual/external-state checks."
  - test: "Simulate a status endpoint error (14-05 human-check #4)."
    expected: "The 'Recarregar status da conexão' button appears and the neutral 'Status indisponível' fallback is shown with no inferred positive status."
    why_human: "Error-state rendering and user-facing copy are visual checks; no frontend test exists."
  - test: "Inspect DevTools → Application Storage and the URL after the flow (14-05 human-check #5)."
    expected: "No token, MSAL cache, authorization code, state, nonce or client secret appears in localStorage/sessionStorage/indexedDB/cookies or the URL."
    why_human: "Credential absence in a live browser session cannot be proven by static code scan alone."
  - test: "Perform one live Microsoft OAuth login round-trip and register the exact redirect URI in the Azure app registration (14-VALIDATION.md, 14-SECURITY.md; CONN-02/04/05, D-03, D-16, D-18)."
    expected: "User is redirected to the official Microsoft page, consents, returns via form_post to https://southamerica-east1-podsadministrator.cloudfunctions.net/sharepoint_oauth_callback, lands on /settings with the account bound to the Firebase UID, and no credential is ever typed or pasted."
    why_human: "Requires a real Microsoft tenant, Azure portal access and browser interaction; no real credentials were used in this phase by explicit directive."
  - test: "Verify Firestore TTL deployment for sharepointOAuthTransactions.expiresAt (deployment check; emulator-gated test skipped)."
    expected: "The fieldOverride TTL is live in the deployed Firestore instance and expired OAuth transactions are removed automatically; OAUTH_TRANSACTION_TTL_SECONDS remains 600."
    why_human: "test_firestore_rules.py::test_ttl_policy is skipped when FIRESTORE_EMULATOR_HOST is not set; deployment state cannot be verified from the codebase."
---

# Phase 14: OAuth e Ciclo de Vida da Conexão Verification Report

**Phase Goal:** Usuário conecta e desconecta sua conta Microsoft com segurança e vê sempre o estado real da conexão — sem nunca manusear segredos.
**Verified:** 2026-11-19T17:12:53Z
**Status:** human_needed
**Re-verification:** No — initial verification

## Goal Achievement

### Observable Truths

Consolidated from ROADMAP.md success criteria (non-negotiable contract) and all five PLAN.md `must_haves.truths` frontmatter blocks, deduplicated. PLAN truths may add detail but never reduce the roadmap contract.

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | (SC1) Usuário encontra o card Microsoft SharePoint em Configurações → Integrações e consegue ativar/desativar a integração. | ⚠️ PRESENT_BEHAVIOR_UNVERIFIED | `SettingsModal.tsx:40` imports `IntegrationsSection`, `:348` renders it; `IntegrationsSection.tsx:157` calls `setIntegrationEnabled(nextEnabled)`, `:307` `onCheckedChange`, `:308` aria-label; `sharepointApi.ts` `AUTHENTICATED_ENDPOINTS.setEnabled`; `main.py:19-28` exposes `sharepoint_set_enabled` in `AUTHENTICATED_ENDPOINTS` with `PUBLIC_ENDPOINTS` at `:28`; `test_set_enabled.py` passes. No frontend test exercises the click→API→reload transition — see Human Verification. |
| 2 | (SC2) Usuário inicia "Conectar conta Microsoft", é redirecionado para a página oficial da Microsoft e retorna com a conta vinculada ao seu UID, sem digitar ou colar nenhuma chave. | ✓ VERIFIED | `oauth.py:438` `start_oauth_flow` (HTTPS `authorizationUrl`), `oauth.py:545` `handle_oauth_callback` binds `uid`/`companyId` and persists encrypted cache; `test_oauth_callback.py::test_successful_callback_redirects_to_settings_without_sensitive_params` and start-flow tests pass; no secret input in UI. Live Microsoft round-trip remains a documented human check (external service). |
| 3 | (SC3) Um callback com `state`, nonce, PKCE, tenant ou UID divergente, expirado ou reutilizado é recusado — nenhuma credencial é emitida. | ✓ VERIFIED | `oauth.py:545` validates state/nonce/PKCE/claims/tid/uid/expiry/reuse; `test_oauth_transaction.py` (atomic single-use, replay/tamper/expiry) and `test_oauth_callback.py` (tenant/UID divergence, nonces, no credential emission) pass in the full suite. |
| 4 | (SC4) Usuário vê a identidade da conta conectada, um dos estados `disabled`/`disconnected`/`connected`/`syncing`/`problems` e a data/hora da última sincronização bem-sucedida. | ✓ VERIFIED | `oauth.py:230` `get_connection_status` normalizes unknown values to `problems`; `test_connection_status.py` covers enum + no fabricated timestamp; `IntegrationsSection.tsx:32` `ALLOWED_STATUSES`, `:40` `STATUS_META`, `:130` strict validation with neutral fallback; UI visual rendering routed to human verification. |
| 5 | (SC5) Usuário desconecta a conta (estado muda para `disconnected`, documentos já sincronizados permanecem) e, com refresh token revogado/expirado, é orientado a reconectar sem substituição automática da identidade do criador. | ✓ VERIFIED | `oauth.py:330` `disconnect` best-effort revoke + token-envelope delete + `disconnected` status; `test_disconnect.py` (incl. revocation failure) and `test_connection_status.py::test_expired_refresh_token_problems_without_creator_swap` pass. |
| 6 | (14-01) O guard AST continua exigindo autenticação em todos os handlers, com uma exceção pública futura reservada apenas ao callback OAuth. | ✓ VERIFIED | `main.py:19-26` `AUTHENTICATED_ENDPOINTS`, `:28` `PUBLIC_ENDPOINTS = ("sharepoint_oauth_callback",)`; `test_endpoint_guards.py::test_all_handlers_are_authenticated_or_explicit_public` passes; no outbound imports in `main.py` (grep confirmed). |
| 7 | (14-01/14-04/14-05) Nenhuma chave, token, segredo, code, state, nonce ou cache é gravado no navegador ou em arquivo/log/env frontend. | ✓ VERIFIED | Grep of `IntegrationsSection.tsx` and `sharepointApi.ts`: no localStorage/sessionStorage/indexedDB/cookie/URLSearchParams/secret literals; `test_no_temp_persistence.py`, `test_oauth_callback.py` absence asserts, `responses.py:20-22` no-store/private headers, `.env.example` names only. |
| 8 | (14-02/14-03) Nenhuma linha de requirements/lockfile/import muda antes de humano confirmar legitimidade de `msal==1.39.0`; audit table SUS existe; gate blocking-human fechado por humano, não auto-aprovado. | ✓ VERIFIED | `14-RESEARCH.md ## Package Legitimacy Audit` (msal SUS) read-only assert passed in 14-02; `14-02-SUMMARY.md:37,85,96` records explicit operator approval "Aprovar e prosseguir (Recommended)"; git history shows `msal==1.39.0` added only in 14-03 (`requirements.txt:5`), never in 14-02. |
| 9 | (14-03) Configuração expõe redirect URI exata e allowlist de tenants como identificadores não secretos, falhando fechado quando ausentes. | ✓ VERIFIED | `config.py:70-71` `ms_redirect_uri`/`ms_allowed_tenant_ids`, `:105` require_identifiers; `test_config_secrets.py` and 14-04-plan fail-closed tests pass; `.env.example:39-43` documents names only. |
| 10 | (14-03) Escopos Microsoft permanecem exatamente `Files.ReadWrite`, `Sites.Read.All`, `offline_access`; nenhum escopo de diretório é adicionado. | ✓ VERIFIED | `msal_client.py:17` `SHAREPOINT_SCOPES` exact tuple; `msal_client.py:28` `_RESERVED_SCOPES` strips MSAL-owned values on the wire; `test_msal_client.py::test_scope_constant_is_not_widened` and `test_scopes_exactly_as_documented` pass; `14-REVIEW-FIX.md` CR-01 documents nonce/reserved-scope fix. |
| 11 | (14-03) Todo tráfego Microsoft sai de `msal_client.py`/`graph_client.py`; `main.py` continua sem import de cliente outbound. | ✓ VERIFIED | Grep of `main.py` for msal/graph/requests/urllib/httpx imports: none; `msal_client.py` is the only production MSAL importer; `test_endpoint_guards.py` asserts the prohibition. |
| 12 | (14-03) Cache MSAL serializado/cifrado em envelope AES-256-GCM sem expor segredos em logs/env frontend/disco temporário. | ✓ VERIFIED | `msal_client.py:129` `serialize_token_cache`, `oauth.py:220` / `oauth.py:660` `encrypt_blob(..., MSAL_CACHE_PURPOSE, ...)`, `SharePointStore.save_token_envelope`; `test_msal_client.py` and `test_no_temp_persistence.py` pass; no secret logging found. |
| 13 | (14-04/14-05) Transação OAuth contém UID Firebase, companyId, state/nonce/PKCE e expiração, e é consumida exatamente uma vez; TTL configurado. | ✓ VERIFIED | `oauth.py:438-484` transaction creation (`expiresAt` at `:479`)/`OAUTH_TRANSACTION_TTL_SECONDS = 600` at `:31`; `test_oauth_transaction.py` single-use + replay pass; `firestore.indexes.json` TTL fieldOverride present. Deployment of TTL is a documented deployment check. |
| 14 | (14-05) A UI cobre carregamento, erro, disabled, disconnected, connected, syncing e problems com rótulos aprovados e acessibilidade. | ⚠️ PRESENT_BEHAVIOR_UNVERIFIED | `IntegrationsSection.tsx` has all branches (`:343` neutral/unknown, `:357` disabled, `:364` disconnected, `:383` problems, `:416` syncing), `Reconectar conta Microsoft` at `:203`, `Loader2` spinner at `:218`, `initialFocus` at `:241`, `divide-y` at `:317`, no `font-medium`/`AlertTitle`/`data.enabled`; UI review fix disposition confirms 17 fixes. No frontend tests exist for visual/accessibility behavior — see Human Verification. |

**Score:** 12/14 truths verified (2 present, behavior-unverified)

### Deferred Items

None. No failed truth is explicitly addressed by a later milestone phase. Phases 15–18 cover delegated reading, R2 staging, conflict handling and reproducibility — none covers the OAuth connection lifecycle concerns in this phase. The Phase 13 UAT dependency (D-18) remains a milestone-level verification item owned by Phase 13, not a deferred Phase 14 gap.

### Advisory (New Scope, Unevidenced)

Not applicable — initial verification (no re-verification round).

### Required Artifacts

All artifacts below pass existence, substantive-content and wiring checks. GSD `query verify.artifacts` returned empty arrays because the PLAN frontmatter uses string lists rather than the object form the query expects; verification was performed manually against the real files.

| Artifact | Expected | Status | Details |
|----------|----------|--------|---------|
| `apis/sharepoint-functions/main.py` | Private status/set-enabled/start/disconnect endpoints + public callback | ✓ VERIFIED | `AUTHENTICATED_ENDPOINTS` 4 handlers, `PUBLIC_ENDPOINTS` callback only, `_authenticated` wrapper; 436 lines substantive. |
| `apis/sharepoint-functions/oauth.py` | OAuth lifecycle + status/toggle/disconnect | ✓ VERIFIED | `start_oauth_flow`, `handle_oauth_callback`, `get_connection_status`, `set_integration_enabled`, `disconnect`, TTL constant. |
| `apis/sharepoint-functions/config.py` | Fail-closed config incl. redirect URI + tenant allowlist | ✓ VERIFIED | `require_identifiers()` includes both new identifiers; names-only errors. |
| `apis/sharepoint-functions/msal_client.py` | Only production MSAL importer | ✓ VERIFIED | Exact scopes, reserved-scope stripping, cache serialize/deserialize, no secret logging. |
| `apis/sharepoint-functions/graph_client.py` | Narrow Graph adapter | ✓ VERIFIED | Bearer header, timeout, sanitized errors, revoke endpoint. |
| `apis/sharepoint-functions/requirements.txt` | `msal==1.39.0` only after human gate | ✓ VERIFIED | Single pinned line at `:24`. |
| `apis/sharepoint-functions/tests/test_connection_status.py` | Status enum/no fabricated timestamp | ✓ VERIFIED | Passes in full suite. |
| `apis/sharepoint-functions/tests/test_endpoint_guards.py` | AST handler auth guard | ✓ VERIFIED | Passes; compares discovered handlers to auth∪public. |
| `apis/sharepoint-functions/tests/test_oauth_transaction.py` | Atomic single-use transaction | ✓ VERIFIED | Passes (replay/tamper/expiry). |
| `apis/sharepoint-functions/tests/test_oauth_callback.py` | Callback validation + clean redirect | ✓ VERIFIED | Passes (divergent state/nonce/tenant/UID, no secret emission). |
| `apis/sharepoint-functions/tests/test_disconnect.py` | Disconnect cleanup + best-effort revoke | ✓ VERIFIED | Passes. |
| `apis/sharepoint-functions/tests/test_set_enabled.py` | Toggle backend contract | ✓ VERIFIED | Passes. |
| `apis/sharepoint-functions/tests/test_msal_client.py` | MSAL mocked behavior | ✓ VERIFIED | Passes. |
| `apis/sharepoint-functions/tests/test_config_secrets.py` | Fail-closed config tests | ✓ VERIFIED | Passes. |
| `apis/sharepoint-functions/tests/conftest.py` | Test fakes | ✓ VERIFIED | Provides redirect URI + tenant allowlist fixtures. |
| `apps/web/src/components/IntegrationsSection.tsx` | Full-state card with operable switch | ✓ VERIFIED | 435 lines; all 7 states + loading/error; switch wired; UI review fixes confirmed by grep. |
| `apps/web/src/components/SettingsModal.tsx` | Renders card on integrations tab | ✓ VERIFIED | Import `:40`, render `:348`. |
| `apps/web/src/services/sharepointApi.ts` | Credential-blind typed client | ✓ VERIFIED | 4 endpoints incl. setEnabled; Firebase token; no storage/URL parsing. |
| `apps/web/src/vite-env.d.ts` | Typed env var | ✓ VERIFIED | `VITE_SHAREPOINT_FUNCTIONS_URL` declared. |
| `.env.example` | Non-secret names only | ✓ VERIFIED | Functions URL + secret names, no values. |
| `firestore.indexes.json` | TTL fieldOverride | ✓ VERIFIED | `sharepointOAuthTransactions.expiresAt` TTL true. |

### Key Link Verification

GSD `query verify.key-links` returned empty arrays for the same frontmatter-shape reason; links verified manually.

| From | To | Via | Status | Details |
|------|----|-----|--------|---------|
| SettingsModal | IntegrationsSection | import + render at `:348` | ✓ WIRED | Integrations tab only. |
| IntegrationsSection | GET/POST sharepoint_connection_status + sharepoint_set_enabled | `sharepointApi` calls at `:157`, `:307` | ✓ WIRED | Switch handler awaits mutation then reloads status. |
| IntegrationsSection | GET sharepoint_connection_status | `getConnectionStatus` + Bearer from `auth.currentUser.getIdToken()` | ✓ WIRED | Base read from typed `VITE_SHAREPOINT_FUNCTIONS_URL`. |
| main.py AUTHENTICATED_ENDPOINTS / PUBLIC_ENDPOINTS | test_endpoint_guards.py | AST union comparison | ✓ WIRED | Test passes. |
| 14-02 blocking-human checkpoint | requirements.txt | recorded human approval → 14-03 | ✓ WIRED | `msal==1.39.0` added only in 14-03. |
| config.SharePointSettings | msal_client.build_confidential_client | tenant-derived authority + Secret Manager | ✓ WIRED | Tests pass with fakes. |
| config.SharePointSettings | graph_client.get_me | Bearer + timeout | ✓ WIRED | 403 fallback to verified ID-token claims. |
| msal_client.serialize_token_cache | crypto.encrypt_blob → SharePointStore.save_token_envelope | `oauth.handle_oauth_callback:660` | ✓ WIRED | Callback test asserts encrypted envelope persisted. |
| POST sharepoint_oauth_start | oauth.start_oauth_flow → msal_client.initiate_auth_code_flow → sharepointOAuthTransactions | handler → flow → store | ✓ WIRED | Start tests pass. |
| POST sharepoint_oauth_callback | oauth.handle_oauth_callback → redeem → get_me → encrypt → store | public handler, form_post | ✓ WIRED | Callback tests pass. |
| PUBLIC_ENDPOINTS | sharepoint_oauth_callback → 302 /settings | `Response` redirect | ✓ WIRED | Test asserts exact path, no sensitive params. |
| GET sharepoint_connection_status | oauth.get_connection_status → acquire_token_silent → problems | handler → store → MSAL | ✓ WIRED | Status tests pass. |
| POST sharepoint_disconnect | oauth.disconnect → revoke_sign_in_sessions → delete envelope | handler → graph + store | ✓ WIRED | Disconnect tests pass. |
| IntegrationsSection | sharepointApi → POST oauth_start / disconnect → /settings reload | client functions + navigation | ✓ WIRED | Code paths traced; live reload is human check. |

### Data-Flow Trace (Level 4)

| Artifact | Data Variable | Source | Produces Real Data | Status |
|----------|---------------|--------|--------------------|--------|
| IntegrationsSection.tsx | `status` / `accountEmail` / `lastSuccessfulSyncAt` | `GET sharepoint_connection_status` → `oauth.get_connection_status` → Firestore `sharepointSettings/default` | ✓ | ✓ FLOWING |
| IntegrationsSection.tsx | `switchEnabled` | derived from `status === "disabled"` (no `data.enabled`) | ✓ | ✓ FLOWING |
| sharepointApi.ts | `authorizationUrl` | `POST sharepoint_oauth_start` → MSAL `initiate_auth_code_flow` | ✓ | ✓ FLOWING |
| oauth.py | `msObjectId`/`msTenantId`/`accountEmail` | verified ID-token claims + `graph_client.get_me` fallback | ✓ | ✓ FLOWING |
| oauth.py | encrypted MSAL cache | `msal_client.serialize_token_cache` → `crypto.encrypt_blob` → Firestore | ✓ | ✓ FLOWING |

No static return, hardcoded literal or mock found on a production render path. Tests use fakes by design (D-17); production handlers use real store/MSAL/Graph adapters.

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| Full SharePoint backend suite | `$env:PYTHONDONTWRITEBYTECODE='1'; & "backend\.venv\Scripts\python.exe" -m pytest -q apis/sharepoint-functions/tests/ -p no:cacheprovider` | `236 passed, 1 skipped, 1 warning in 1.31s` | ✓ PASS |
| Skipped test reason | `pytest -rs` | `SKIPPED [1] test_firestore_rules.py:255: FIRESTORE_EMULATOR_HOST not set` | ✓ Deployment check (not a failure) |
| Decision coverage | `gsd query check.decision-coverage-verify <phaseDir> <contextPath>` | `18 honored / 18 total`, `not_honored: []` | ✓ PASS |
| UI fix assertions | grep of `IntegrationsSection.tsx` for reconnect label, switch handler, badge weight, dividers, focus, spinner, no `font-medium`/`data.enabled`/`AlertTitle` | All expected strings present; all forbidden strings absent | ✓ PASS |
| No-secrets scan | grep of frontend files for storage APIs/secret literals + `main.py` for outbound imports | No matches | ✓ PASS |

### Probe Execution

No probes declared in PLAN/SUMMARY and no `scripts/*/tests/probe-*.sh` files relevant to this phase. SKIPPED (no phase-declared probes).

### Requirements Coverage

All 8 requirement IDs declared in PLAN frontmatter are present in `REQUIREMENTS.md` and mapped to Phase 14; no orphans.

| Requirement | Source Plan | Description | Status | Evidence |
|-------------|-------------|-------------|--------|----------|
| CONN-01 | 14-01, 14-05 | Card na aba Integrações com nome, descrição, ícone e botão ativar/desativar | ✓ SATISFIED | `SettingsModal.tsx:348`, `IntegrationsSection.tsx:157,307`, `test_set_enabled.py`; human visual check pending. |
| CONN-02 | 14-02, 14-03, 14-04, 14-05 | Conectar conta Microsoft → redirect oficial | ✓ SATISFIED | `oauth.py:438`, `msal_client.py`, HTTPS authorizationUrl test; live round-trip is human check. |
| CONN-03 | 14-04 | Backend gera state/PKCE/transação Firestore com expiração e UID | ✓ SATISFIED | `oauth.py:438-484`, `test_oauth_transaction.py`, TTL fieldOverride. |
| CONN-04 | 14-04 | Callback valida state/nonce/PKCE/identidade/tenant/expiração/reutilização | ✓ SATISFIED | `oauth.py:545`, `test_oauth_callback.py`, `test_oauth_transaction.py`. |
| CONN-05 | 14-02, 14-03, 14-04, 14-05 | Troca code por credenciais, perfil, vínculo ao UID, cache cifrado | ✓ SATISFIED | `handle_oauth_callback`, `graph_client.py`, `encrypt_blob`, callback tests. |
| CONN-06 | 14-01, 14-05 | Identidade + enum de estados + última sincronização | ✓ SATISFIED | `get_connection_status`, `test_connection_status.py`, `STATUS_META`. |
| CONN-07 | 14-05 | Desconecta, remove credencial, marca disconnected, preserva documentos | ✓ SATISFIED | `oauth.disconnect:330`, `test_disconnect.py`. |
| CONN-08 | 14-05 | Refresh revogado/expirado → reconectar, sem trocar identidade do criador | ✓ SATISFIED | `get_connection_status` problems, `test_connection_status.py`. |

### Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
|------|------|---------|----------|--------|
| `apis/sharepoint-functions/tests/test_firestore_rules.py` | 255 | `pytest.mark.skipif` / `pytest.skip` on `FIRESTORE_EMULATOR_HOST` | ℹ️ Info | Environment-gated deployment test, not a disabled requirement test; recorded as human/deployment check. |
| All phase 14 source files | — | `TBD` / `FIXME` / `XXX` | None | No debt markers found. |
| `apps/web/src/components/IntegrationsSection.tsx` | — | Hardcoded empty data / placeholder copy | None | No stub patterns; UI review BLOCKER (disabled switch) fixed and verified. |

### Human Verification Required

Seven items (including 2 present-but-behavior-unverified truths — code wired, transition/visual behavior not exercised by a test). Per user directive these are documented human/deployment checks, not automated failures. Manual UAT was not performed by this verifier.

### 1. Operate the Microsoft SharePoint switch and confirm status rendering

**Test:** Open `/settings` → Integrações as an authenticated test user; toggle the switch off/on; reload; confirm persisted state.
**Expected:** Switch is operable by mouse/keyboard, calls `sharepoint_set_enabled`, reloads status, state persists, 44×44 target, badge text-bearing.
**Why human:** No frontend test suite exists; the click → API → reload transition and visual affordances cannot be observed by grep.

### 2. Reload persistence and clean URL

**Test:** Reload `/settings` after connecting; inspect URL/fragment.
**Expected:** Status unchanged; no code/state/token/secret/email in URL; return path exactly `/settings`.
**Why human:** Backend redirect is tested, but browser URL state after the live flow needs observation.

### 3. Disconnect flow

**Test:** Disconnect a connected account, confirm the dialog, inspect state and documents.
**Expected:** State becomes `disconnected`, synced documents remain, no sensitive revocation detail surfaced.
**Why human:** Document preservation and dialog UX are external-state/visual checks.

### 4. Status-error fallback

**Test:** Simulate a status endpoint error.
**Expected:** `Recarregar status da conexão` button and neutral `Status indisponível` fallback appear; no inferred positive status.
**Why human:** Error-state rendering is visual; no frontend test exists.

### 5. DevTools storage/URL audit

**Test:** Inspect DevTools → Application Storage and URL after the flow.
**Expected:** No token, MSAL cache, code, state, nonce or secret anywhere.
**Why human:** Live browser credential absence cannot be proven statically.

### 6. Live Microsoft OAuth round-trip + Azure redirect registration

**Test:** Register `https://southamerica-east1-podsadministrator.cloudfunctions.net/sharepoint_oauth_callback` byte-for-byte in the Azure app registration, then perform one real login with consent and `form_post` return.
**Expected:** Official Microsoft page, account bound to Firebase UID, `/settings` return, no key typed/pasted, no credential in URL.
**Why human:** Requires real tenant, Azure portal and browser interaction; no real credentials used in this phase (D-16/D-18).

### 7. Firestore TTL deployment

**Test:** Confirm the deployed Firestore instance enforces the `sharepointOAuthTransactions.expiresAt` TTL and that expired transactions are removed.
**Expected:** TTL active in production with `OAUTH_TRANSACTION_TTL_SECONDS = 600`.
**Why human:** Emulator-gated test skipped; deployment state not observable from code.

### Gaps Summary

No BLOCKER gaps. All roadmap success criteria and plan truths are implemented in code: backend endpoints and guards are present, substantive and wired; the callback security validation, encrypted cache, disconnect, and status/problems transitions are exercised by a passing 236-test suite (1 emulator-gated skip). The UI review BLOCKER (permanently disabled switch) was fixed by adding the authenticated `sharepoint_set_enabled` contract and wiring `onCheckedChange`, independently confirmed in the current source. Two truths remain PRESENT_BEHAVIOR_UNVERIFIED because no frontend test suite exists to exercise the click → API → reload transition or the visual/accessibility contract; these, plus the documented live OAuth, Azure registration, storage audit and Firestore TTL deployment checks, require human verification before the phase can be marked passed. Status is `human_needed`, not `passed`; no `gaps:` block is emitted because no must-have failed.

---

_Verified: 2026-11-19T17:12:53Z_
_Verifier: the agent (gsd-verifier)_
