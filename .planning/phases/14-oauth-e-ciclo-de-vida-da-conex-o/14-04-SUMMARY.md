---
phase: 14-oauth-e-ciclo-de-vida-da-conex-o
plan: 04
subsystem: auth
tags: [oauth, pkce, msal, graph, firestore, aes-256-gcm, firebase-functions]

requires:
  - phase: 14-oauth-e-ciclo-de-vida-da-conex-o
    provides: "14-01 authenticated connection-status endpoint, reserved public callback name and AST endpoint guards"
  - phase: 14-oauth-e-ciclo-de-vida-da-conex-o
    provides: "14-03 pinned msal 1.39.0, isolated MSAL/Graph adapters and exact HTTPS redirect URI configuration"
provides:
  - "Authenticated POST sharepoint_oauth_start returning only an HTTPS Microsoft authorizationUrl"
  - "Short-lived, UID/tenant-bound, single-use OAuth transactions in sharepointOAuthTransactions"
  - "Public form_post sharepoint_oauth_callback with state/nonce/tenant/UID/expiry/replay validation"
  - "MSAL code redemption, minimal Graph profile, AES-256-GCM token cache and Microsoft↔Firebase binding"
  - "Fixed 302 /settings redirect with no query or credential material"
affects: [15, 16, 17, 18, oauth, sharepoint, security-review, uat]

actuals:
  tokens: 12928
  tasks: 3
  commits: 7
  plan_head_before: 034ad978332ff6d5958ff543650edafa330f23b4

tech-stack:
  added: [oauth.py, test_oauth_transaction.py, test_oauth_callback.py]
  patterns:
    - "Lazy adapter injection: MSAL/Graph imported only inside oauth.py, never in main.py"
    - "Atomic transaction consumption before code redemption"
    - "SHA-256 state/nonce correlation with backend-only PKCE flow"
    - "AES-256-GCM envelope via crypto.encrypt_blob with purpose msal-cache-v1"

key-files:
  created:
    - apis/sharepoint-functions/oauth.py
    - apis/sharepoint-functions/tests/test_oauth_transaction.py
    - apis/sharepoint-functions/tests/test_oauth_callback.py
  modified:
    - apis/sharepoint-functions/main.py
    - apis/sharepoint-functions/tests/test_endpoint_guards.py

key-decisions:
  - "Microsoft Graph 403 is handled by deriving accountEmail from verified id_token_claims; no User.Read or app-only scope was added (D-05)."
  - "The OAuth start transaction stores the raw MSAL flow (including PKCE verifier) only in Firestore; state/nonce hashes are used for correlation and raw values never reach the browser, URL or logs."
  - "The existing connection record is authoritative for firebaseUid/companyId binding; an absent record permits first-time connection."
  - "The AST guard test was updated so the protocol callback is the only public on_request handler (necessary correctness fix)."

patterns-established:
  - "All outbound identity calls stay behind injectable msal_module/graph_module seams."
  - "Every callback refusal uses responses.private_error and allow-listed logging fields only."
  - "No lastSuccessfulSyncAt is fabricated at connection time; it remains reserved for a real sync."

requirements-completed: [CONN-02, CONN-03, CONN-04, CONN-05, CONN-08]

coverage:
  - id: D1
    description: "Authenticated OAuth start returns only an HTTPS Microsoft login URL"
    requirement: CONN-02
    verification:
      - kind: unit
        ref: "apis/sharepoint-functions/tests/test_oauth_transaction.py#test_start_flow_returns_https_microsoft_authorization_url"
        status: pass
      - kind: unit
        ref: "apis/sharepoint-functions/tests/test_oauth_transaction.py#test_start_endpoint_returns_only_authorization_url"
        status: pass
    human_judgment: false
  - id: D2
    description: "UID/tenant-bound expiring single-use transaction with hashed state/nonce and PKCE flow"
    requirement: CONN-03
    verification:
      - kind: unit
        ref: "apis/sharepoint-functions/tests/test_oauth_transaction.py#test_transaction_binds_uid_tenant_hashes_expiry_pkce_and_pending"
        status: pass
      - kind: unit
        ref: "apis/sharepoint-functions/tests/test_oauth_callback.py#test_transaction_is_consumed_before_redemption"
        status: pass
    human_judgment: false
  - id: D3
    description: "Invalid callbacks are refused without emitting a credential"
    requirement: CONN-04
    verification:
      - kind: unit
        ref: "apis/sharepoint-functions/tests/test_oauth_callback.py#test_tampered_state_is_refused_without_redeeming"
        status: pass
      - kind: unit
        ref: "apis/sharepoint-functions/tests/test_oauth_callback.py#test_replayed_transaction_is_refused"
        status: pass
      - kind: unit
        ref: "apis/sharepoint-functions/tests/test_oauth_callback.py#test_uid_mismatch_against_existing_connection_is_refused_without_writes"
        status: pass
    human_judgment: false
  - id: D4
    description: "Successful login persists encrypted cache and verified Microsoft/Firebase binding"
    requirement: CONN-05
    verification:
      - kind: unit
        ref: "apis/sharepoint-functions/tests/test_oauth_callback.py#test_encrypted_cache_and_connection_are_persisted_without_last_sync"
        status: pass
      - kind: unit
        ref: "apis/sharepoint-functions/tests/test_oauth_callback.py#test_graph_403_falls_back_to_id_token_email"
        status: pass
    human_judgment: false
  - id: D5
    description: "No credential, secret, code, state, nonce or cache leaks into URL, response or filesystem"
    requirement: CONN-08
    verification:
      - kind: unit
        ref: "apis/sharepoint-functions/tests/test_oauth_transaction.py#test_response_and_transaction_never_contain_sensitive_values"
        status: pass
      - kind: unit
        ref: "apis/sharepoint-functions/tests/test_oauth_callback.py#test_success_redirects_to_settings_without_sensitive_parameters"
        status: pass
      - kind: unit
        ref: "apis/sharepoint-functions/tests/test_no_temp_persistence.py"
        status: pass
    human_judgment: false
  - id: D6
    description: "Human UAT of the live Microsoft login round-trip (D-18)"
    verification: []
    human_judgment: true
    rationale: "Live tenant credentials and browser interaction are required; explicitly out of scope for this plan and not auto-approved here."

duration: 16min
completed: 2026-11-19
status: complete
---

# Phase 14: OAuth e Ciclo de Vida da Conexão — Plan 04 Summary

**Authorization Code + PKCE SharePoint connection: authenticated start, atomic single-use callback validation and AES-256-GCM MSAL cache bound to the Firebase UID**

## Performance

- **Duration:** 16 min
- **Started:** 2026-11-19T14:05:00Z
- **Completed:** 2026-11-19T14:21:29Z
- **Tasks:** 3/3
- **Files modified:** 5

## Accomplishments

- `POST sharepoint_oauth_start` is Firebase-authenticated, POST-only and returns only `{authorizationUrl}` from a validated HTTPS Microsoft login authority.
- OAuth transactions carry Firebase UID, `companyId`, SHA-256 state/nonce hashes, the backend-only MSAL PKCE flow, `expiresAt` and `status="pending"`, and are consumed atomically before redemption.
- The public `form_post` callback rejects tampered/unknown state, expiry, replay, nonce mismatch, out-of-allowlist `tid`, UID/company mismatch and redemption/Graph failures with sanitized private responses.
- Success redeems via the isolated MSAL adapter, reads a minimal Graph profile with a claims-only fallback for HTTP 403, encrypts the MSAL cache with AES-256-GCM (`msal-cache-v1`) and writes a verified `sharepointConnection` without fabricating `lastSuccessfulSyncAt`.
- The browser receives exactly `Location: /settings` with no query, fragment, code, state, token, secret or email.

## Task Commits

Each task was committed atomically (TDD: failing test commit followed by implementation commit):

1. **Task 1: Início autenticado com transação de uso único** — test `39da6ad`, feat `353954b`
2. **Task 2: Callback com validação e consumo atômico** — test `442db2b`, feat `4ad6f62`
3. **Task 3: Redenção, vínculo e cache cifrado** — test `b6472d6`, feat `ba9a278`

**Plan metadata:** `docs(14-04): complete OAuth core and connection lifecycle plan` (final docs commit)

## Files Created/Modified

- `apis/sharepoint-functions/oauth.py` — OAuth core: start flow, transaction store, form parser, validation, redemption, encrypted persistence and redirect.
- `apis/sharepoint-functions/main.py` — authenticated `sharepoint_oauth_start` and sole public `sharepoint_oauth_callback`.
- `apis/sharepoint-functions/tests/test_oauth_transaction.py` — synthetic start/transaction contract tests.
- `apis/sharepoint-functions/tests/test_oauth_callback.py` — synthetic validation, replay, success, encryption and redirect tests.
- `apis/sharepoint-functions/tests/test_endpoint_guards.py` — AST guard updated for the single public callback exception.

## Decisions Made

- Graph HTTP 403 is treated as a missing-permission condition and `accountEmail` falls back to `preferred_username`/`email` from already-verified ID-token claims. No `User.Read`, `Directory.Read` or app-only scope was added; this ambiguity is recorded per D-05.
- Raw state, nonce and the MSAL flow (with PKCE verifier) remain only in the short-lived Firestore transaction because MSAL needs them to redeem; hashes provide correlation and raw values never enter the browser, URL, logs or VCS.
- A pre-existing `sharepointConnection` record is authoritative for `firebaseUid`/`companyId`; a missing record permits first-time connection.
- The endpoint-guard AST test was changed so exactly one `on_request` handler (the protocol callback) is public, matching `PUBLIC_ENDPOINTS`.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Endpoint guard rejected the required public callback**
- **Found during:** Task 2 (callback registration)
- **Issue:** `test_endpoint_guards.py` asserted every `on_request` handler had `@_authenticated`, which contradicts the plan's `PUBLIC_ENDPOINTS` exception.
- **Fix:** Updated the AST assertions to require authentication for all handlers except names in `PUBLIC_ENDPOINTS`, and to require the public handler to be unauthenticated.
- **Files modified:** `apis/sharepoint-functions/tests/test_endpoint_guards.py`
- **Verification:** `pytest -q test_endpoint_guards.py` passed with exactly one public callback.
- **Committed in:** `4ad6f62`

**2. [Rule 1 - Bug] TDD test fakes patched the same module function recursively**
- **Found during:** Task 1 GREEN verification
- **Issue:** `test_oauth_transaction.py` monkeypatched `oauth.start_oauth_flow` and then called it through a helper, causing recursion (HTTP 500).
- **Fix:** Captured the original function before patching and injected settings/store/MSAL fakes explicitly; patched `auth.resolve_auth_context` for handler tests.
- **Files modified:** `apis/sharepoint-functions/tests/test_oauth_transaction.py`
- **Verification:** 10/10 transaction tests pass.
- **Committed in:** `353954b`

---

**Total deviations:** 2 auto-fixed (2 Rule 1 correctness fixes)
**Impact on plan:** Both were required to make the planned public callback and TDD harness correct. No scope creep and no security-control weakening.

## Issues Encountered

- The initial RED run for Task 1 failed at collection (`ModuleNotFoundError: oauth`) — expected and consistent with the project's established RED pattern.
- An over-strict early assertion expected raw state/nonce to be absent from the backend transaction; corrected to assert they are absent from URL/response and present only in the backend Firestore flow.
- `test_graph_transport_error_is_refused_without_credential` was deferred from Task 2 to Task 3 because Graph is only called on the success path.
- `npm run web:build` passed with only pre-existing chunk-size warnings.

## User Setup Required

None - no external service configuration was performed in this plan. Live Microsoft tenant configuration and the registered redirect URI come from 14-02/14-03.

## Next Phase Readiness

- OAuth core is complete and mock-verified; downstream phases can consume the authenticated status endpoint and the persisted `sharepointConnection` binding.
- D-18 human UAT of the live Microsoft round-trip remains explicitly out of scope and was not auto-approved.

## Self-Check: PASSED

- SUMMARY.md and all four plan-owned artifacts exist on disk.
- All six task commits (`39da6ad`, `353954b`, `442db2b`, `4ad6f62`, `b6472d6`, `ba9a278`) are present in git history.

---
*Phase: 14-oauth-e-ciclo-de-vida-da-conex-o*
*Completed: 2026-11-19*
