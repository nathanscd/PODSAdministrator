---
phase: 14-oauth-e-ciclo-de-vida-da-conex-o
fixed_at: 2026-11-19T15:38:41Z
review_path: .planning/phases/14-oauth-e-ciclo-de-vida-da-conex-o/14-REVIEW.md
iteration: 1
findings_in_scope: 6
fixed: 6
skipped: 0
status: all_fixed
---

# Phase 14: Code Review Fix Report

**Fixed at:** 2026-11-19T15:38:41Z
**Source review:** .planning/phases/14-oauth-e-ciclo-de-vida-da-conex-o/14-REVIEW.md
**Iteration:** 1

**Summary:**
- Findings in scope: 6 (CR-01, WR-01..WR-05)
- Fixed: 6
- Skipped: 0
- Optional Info IN-01 addressed with the CR-01 test changes (real-MSAL contract test + library-faithful fakes)

## Fixed Issues

### CR-01: OAuth callback can never succeed against real MSAL 1.39.0 — caller-supplied nonce overwrites MSAL's nonce

**Status:** fixed: requires human verification
**Files modified:** `apis/sharepoint-functions/msal_client.py`, `apis/sharepoint-functions/oauth.py`, `apis/sharepoint-functions/tests/test_msal_client.py`, `apis/sharepoint-functions/tests/test_oauth_callback.py`, `apis/sharepoint-functions/tests/test_oauth_transaction.py`
**Commit:** `ad79c03`
**Applied fix:** `initiate_auth_code_flow()` no longer accepts or writes a caller nonce; MSAL's raw `flow["nonce"]` survives untouched. `start_oauth_flow()` derives `nonceHash` as `sha256(flow["nonce"])`; `handle_oauth_callback()` compares the ID-token nonce claim directly to that hash. Added an offline real-MSAL contract test (tenant discovery stubbed) pinning the raw-nonce/hash relationship and updated all fakes to mirror MSAL. While making the contract test real, a second MSAL 1.39.0 incompatibility on the same path was found: `offline_access` is a reserved scope rejected by `ConfidentialClientApplication.initiate_auth_code_flow`. The documented `SHAREPOINT_SCOPES` constant is unchanged; a `_request_scopes()` helper now strips reserved scopes on the wire (MSAL re-adds them itself). Also applied to `acquire_token_silent()` for consistency.

### WR-01: Public OAuth callback has no top-level error boundary

**Status:** fixed
**Files modified:** `apis/sharepoint-functions/main.py`, `apis/sharepoint-functions/tests/test_oauth_callback.py`
**Commit:** `212ebb1`
**Applied fix:** `sharepoint_oauth_callback()` now wraps both form parsing and callback handling. `oauth.OAuthError` maps to a sanitized 400; any unexpected exception maps to a sanitized 500 with allow-listed `log_event` fields (`endpoint`, `outcome`, `status`, `error_kind`, `request_id`) and `PRIVATE_NO_STORE_HEADERS`. Added tests for both paths, including assertions that no exception text or form credentials reach the response or logs.

### WR-02: Refreshed MSAL cache is discarded

**Status:** fixed: requires human verification
**Files modified:** `apis/sharepoint-functions/oauth.py`, `apis/sharepoint-functions/tests/test_connection_status.py`
**Commit:** `4fb4423`
**Applied fix:** Added `_persist_refreshed_cache()`: after a silent acquisition with no error, the client cache is re-serialized; if it changed, it is re-encrypted with the envelope's existing `keyVersion` and written back through `save_token_envelope()`. Failures are best-effort and logged only as `cache_persist_failed`. Tests cover rewrite-on-mutation, no rewrite when unchanged, and failure isolation.

### WR-03: Documented functions base URL points to the wrong region/project

**Status:** fixed
**Files modified:** `.env.example`
**Commit:** `fe69dd1`
**Applied fix:** `VITE_SHAREPOINT_FUNCTIONS_URL` now documents `https://southamerica-east1-podsadministrator.cloudfunctions.net`, matching the `region="southamerica-east1"` decorators and project id, with a comment that the value must match the deployed region/project.

### WR-04: Documented OAuth redirect URI routes to the SPA, not the callback function

**Status:** fixed
**Files modified:** `.env.example`
**Commit:** `0287863`
**Applied fix:** `SHAREPOINT_MS_REDIRECT_URI` now documents the real public function URL `https://southamerica-east1-podsadministrator.cloudfunctions.net/sharepoint_oauth_callback`, with a note that Hosting's `** -> /index.html` rewrite does not serve that path.

### WR-05: OAuth transactions are never deleted

**Status:** fixed: requires human verification
**Files modified:** `apis/sharepoint-functions/oauth.py`, `firestore.indexes.json`, `apis/sharepoint-functions/tests/test_oauth_callback.py`, `apis/sharepoint-functions/tests/test_firestore_rules.py`
**Commit:** `83a37ff`
**Applied fix:** `consume_transaction()` now deletes the transaction document inside the same Firestore transaction instead of marking it `consumed`, so raw state/nonce/PKCE verifier data is removed on success. Added a Firestore TTL override on `sharepointOAuthTransactions.expiresAt` for abandoned flows. Tests assert no raw flow remains after success, no redemption after expiry, and the TTL policy is present.

## Skipped Issues

None — all in-scope findings were applied.

## Verification

- Tier 1: every modified section was re-read after editing; no unrelated files were changed.
- Tier 2: Python `ast.parse` on all edited `.py` files and `JSON.parse` equivalent on `firestore.indexes.json` passed.
- Targeted pytest after each fix; final full SharePoint suite: `217 passed, 1 skipped, 1 warning in 1.66s` (warning is the pre-existing pytest-asyncio deprecation).
- Gates ran in the **main checkout** (`workflow.use_worktrees=false`), not an isolated worktree, so the results are reproducible from the tree the reader sees. No worktree or recovery sentinel was created.
- No frontend source was changed (only `.env.example` documentation), so `npm run web:build` was not needed.

## Residual items for human verification

1. MSAL 1.39.0's `acquire_token_silent(scopes, account=None)` is a documented no-op. WR-02 now persists a refreshed cache whenever MSAL actually returns one, but production will not refresh until an account is supplied. Choosing an account without enabling account switching is an identity-binding decision outside this fix scope.
2. The Firestore TTL policy must be deployed (`firebase deploy --only firestore:indexes`) before abandoned flows are actually removed; the test only verifies the repository configuration.
3. WR-04 updates documentation only; the exact callback URL must also be registered in the Microsoft Entra app registration.
4. CR-01's real-MSAL contract test is offline. One live OAuth login/UAT is still needed to confirm tenant registration and redirect matching; no manual UAT was performed here.

---

_Fixed: 2026-11-19T15:38:41Z_
_Fixer: the agent (gsd-code-fixer)_
_Iteration: 1_
