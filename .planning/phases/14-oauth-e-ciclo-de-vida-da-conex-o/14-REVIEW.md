---
phase: 14-oauth-e-ciclo-de-vida-da-conex-o
reviewed: 2026-11-19T15:10:45Z
depth: standard
files_reviewed: 19
files_reviewed_list:
  - .env.example
  - apis/sharepoint-functions/config.py
  - apis/sharepoint-functions/graph_client.py
  - apis/sharepoint-functions/main.py
  - apis/sharepoint-functions/msal_client.py
  - apis/sharepoint-functions/oauth.py
  - apis/sharepoint-functions/requirements.txt
  - apis/sharepoint-functions/tests/conftest.py
  - apis/sharepoint-functions/tests/test_config_secrets.py
  - apis/sharepoint-functions/tests/test_connection_status.py
  - apis/sharepoint-functions/tests/test_disconnect.py
  - apis/sharepoint-functions/tests/test_endpoint_guards.py
  - apis/sharepoint-functions/tests/test_msal_client.py
  - apis/sharepoint-functions/tests/test_oauth_callback.py
  - apis/sharepoint-functions/tests/test_oauth_transaction.py
  - apps/web/src/components/IntegrationsSection.tsx
  - apps/web/src/components/SettingsModal.tsx
  - apps/web/src/services/sharepointApi.ts
  - apps/web/src/vite-env.d.ts
findings:
  critical: 1
  warning: 5
  info: 1
  total: 7
status: issues_found
---

# Phase 14: Code Review Report

**Reviewed:** 2026-11-19T15:10:45Z
**Depth:** standard
**Files Reviewed:** 19
**Status:** issues_found

## Summary

Reviewed the 19 source files identified in `key_files.created`/`key_files.modified` of summaries 14-01 through 14-05 (a git cross-check against the phase-start commit found no additional changed source files). No structural (`fallow`) pre-pass findings were supplied, so there is no structural section.

The defensive design is real and mostly well executed: fail-closed config with names-only errors, authenticated handlers plus an AST-enforced public-callback exception, atomic single-use Firestore transaction consumption, tenant/UID/nonce checks, AES-256-GCM envelopes with AAD binding, sanitized errors and credential-blind frontend code. No injection, unsafe deserialization, hardcoded production secret or XSS path was found in scope.

The central OAuth handshake, however, is broken against the pinned `msal==1.39.0`: the implementation overwrites MSAL's own nonce in the flow dict with a separate application nonce, which makes both MSAL's internal nonce validation and the application's own nonce-hash check fail. Every real Microsoft login will terminate in an unhandled server error, and the mock suite passes only because the fakes invent a nonce contract the real library does not implement. Deployment documentation also contradicts the deployed function region/URL and points the OAuth callback at a Hosting path with no rewrite.

## Critical Issues

### CR-01: OAuth callback can never succeed against real MSAL 1.39.0 — caller-supplied nonce overwrites MSAL's nonce

**File:** `apis/sharepoint-functions/msal_client.py:80`; `apis/sharepoint-functions/oauth.py:362-379`, `apis/sharepoint-functions/oauth.py:513-525`
**Issue:** MSAL 1.39.0's `initiate_auth_code_flow` generates its own nonce, sends `sha256(nonce)` as the OIDC `nonce` parameter, and stores the *raw* nonce in `flow["nonce"]` (verified in the installed package: `backend/.venv/Lib/site-packages/msal/oauth2cli/oidc.py:282-285`). Redemption then requires `id_token_claims["nonce"] == sha256(flow["nonce"])` (`oidc.py:300-308`) and raises `RuntimeError` otherwise. `msal_client.py:80` unconditionally replaces that raw nonce with the unrelated nonce generated at `oauth.py:363`, and `oauth.py:375` persists `_hash(app_nonce)` as `nonceHash`. On callback, `oauth.py:513` passes the corrupted flow to MSAL (raising `RuntimeError` before any result is returned), and even if that were bypassed, `oauth.py:524` compares `_hash(claims["nonce"])` (i.e. `sha256(sha256(msal_nonce))`) against `sha256(app_nonce)`, which cannot match. The public `sharepoint_oauth_callback` has no exception boundary, so the result is an unhandled 500 and no connection is ever persisted. All mock tests pass because `_FakeMsal` echoes the caller's nonce into both the flow and the ID-token claims — behavior real MSAL does not have.

**Fix:** Let MSAL own the nonce and derive the transaction hash from MSAL's flow value:

```python
# msal_client.py — initiate_auth_code_flow(): remove the overwrite at line 80.
flow: dict[str, object] = client.initiate_auth_code_flow(
    list(SHAREPOINT_SCOPES),
    redirect_uri=redirect_uri,
    state=state,
    response_mode="form_post",
)
# Do NOT set flow["nonce"] = nonce — MSAL already put its raw nonce here.
return flow

# oauth.py — start_oauth_flow(): drop the separate app nonce (or accept it but ignore it)
state = secrets.token_urlsafe(32)
flow = adapter.initiate_auth_code_flow(settings, state)
...
"nonceHash": _hash(flow["nonce"]),   # id_token nonce == sha256(flow["nonce"])

# oauth.py — handle_oauth_callback(): compare the claim directly to the stored hash
if _nonempty(claims.get("nonce")) != transaction.get("nonceHash"):
    return _refuse("nonce_mismatch")
```

Add an integration-style contract test that constructs a real `msal.ConfidentialClientApplication` flow (no network) and asserts the flow/claim/hash relationship, so the fakes cannot drift from the library again.

## Warnings

### WR-01: Public OAuth callback has no top-level error boundary, breaking the private-response/no-store contract

**File:** `apis/sharepoint-functions/main.py:355-364`
**Issue:** `sharepoint_oauth_callback` is the only `@https_fn.on_request` handler without `@_authenticated`. Every call in `oauth.handle_oauth_callback` that can raise — `get_transaction`, `consume_transaction`, `redeem_auth_code` (including the `RuntimeError` from CR-01), `crypto.encrypt_blob`, `save_settings` — is either unwrapped or only partially wrapped. An unexpected exception escapes to the Firebase runtime, producing a generic 500 without `PRIVATE_NO_STORE_HEADERS` and without the allow-listed `log_event` fields promised by the module contract. All other endpoints get this protection from `_authenticated`.

**Fix:** Wrap the whole body in a sanitized boundary:

```python
def sharepoint_oauth_callback(request: Any) -> Any:
    if request.method != "POST":
        return responses.to_https_response(
            responses.private_error(ErrorKind.INVALID_REQUEST, status=405)
        )
    try:
        form_fields = oauth.extract_form_fields(request)
        return oauth.handle_oauth_callback(form_fields)
    except oauth.OAuthError:
        return responses.to_https_response(
            responses.private_error(ErrorKind.INVALID_REQUEST)
        )
    except Exception:
        logging_utils.log_event(
            logger, "sharepoint_oauth_callback",
            outcome="internal", status=500,
        )
        return responses.to_https_response(responses.private_error(ErrorKind.INTERNAL))
```

### WR-02: Refreshed MSAL cache is discarded — silent refresh cannot be reused

**File:** `apis/sharepoint-functions/oauth.py:242-255`; `apis/sharepoint-functions/msal_client.py:104-117`
**Issue:** `get_connection_status` decrypts the stored cache, builds a client, calls `acquire_token_silent`, and never serializes the resulting in-memory cache back to the Firestore envelope. MSAL updates the cache when it refreshes an access token (and rotates a refresh token where rotation is enabled). Because the updated cache is dropped, every subsequent status check starts from the original stale cache; with refresh-token rotation this turns a healthy connection into `invalid_grant` and then persists a spurious `problems` status. This defeats the stated purpose of validating the cached credential.

**Fix:** After a successful silent acquisition, serialize and persist the refreshed cache (new `crypto.encrypt_blob` with the stored key version) before returning; add a test asserting the envelope is rewritten only on a cache mutation. If rotation is intentionally unsupported, document that limitation explicitly rather than implying ongoing validation.

### WR-03: Documented functions base URL points to the wrong region/project

**File:** `.env.example:28`; `apis/sharepoint-functions/main.py:71-76` (and every other handler decorator)
**Issue:** All SharePoint handlers deploy with `region="southamerica-east1"`, and plan 14-01 explicitly required documenting `https://southamerica-east1-podsadministrator.cloudfunctions.net`. `.env.example` instead publishes `https://us-central1-podsadm.cloudfunctions.net` — wrong region and wrong project id. A deployment that follows the documented example makes every frontend `fetch` in `apps/web/src/services/sharepointApi.ts:83` target a non-existent endpoint (404), so status/start/disconnect all fail.

**Fix:** Set `.env.example:28` to `VITE_SHAREPOINT_FUNCTIONS_URL=https://southamerica-east1-podsadministrator.cloudfunctions.net` (or the exact observed codebase base URL) and add a comment that the value must match the deployed region and project.

### WR-04: Documented OAuth redirect URI routes to the SPA, not the callback function

**File:** `.env.example:35`; `firebase.json:36-41`; `apis/sharepoint-functions/main.py:348-355`
**Issue:** `.env.example` documents `SHAREPOINT_MS_REDIRECT_URI=https://SEU-APP.web.app/api/sharepoint/oauth/callback`, but Firebase Hosting rewrites `**` to `/index.html` and defines no rewrite for that path. Microsoft's `form_post` response would land on the single-page app instead of the public `sharepoint_oauth_callback` function, so the flow can never be completed. The redirect URI is also registered with Microsoft and must match byte-for-byte; a template that silently routes to the wrong target invites a broken production configuration.

**Fix:** Document the actual function URL, e.g. `SHAREPOINT_MS_REDIRECT_URI=https://southamerica-east1-podsadministrator.cloudfunctions.net/sharepoint_oauth_callback`, or add an explicit Hosting rewrite to the callback function and keep the documented path consistent with the app registration.

### WR-05: OAuth transactions are never deleted — "short-lived" credentials persist indefinitely

**File:** `apis/sharepoint-functions/oauth.py:112-159`, `apis/sharepoint-functions/oauth.py:371-381`
**Issue:** Transactions are described as short-lived (10-minute `expiresAt`), and `consume_transaction` only flips `status` to `consumed`. No code path deletes expired or consumed documents, and no Firestore TTL policy is present in the repository. Each stored `flow` contains the raw MSAL state, nonce and PKCE verifier. Those values accumulate in `sharepointOAuthTransactions` indefinitely, contradicting the stated lifetime and broadening the impact of a Firestore read/export.

**Fix:** Delete the transaction document after successful consumption (inside the same Firestore transaction) and add a TTL policy on `expiresAt` for abandoned flows, or at minimum schedule cleanup of documents with `expiresAt` in the past. Add a test asserting no raw flow data remains after success/expiry.

## Info

### IN-01: MSAL fakes encode a nonce contract the real library does not implement

**File:** `apis/sharepoint-functions/tests/test_oauth_callback.py:48-66`, `apis/sharepoint-functions/tests/test_oauth_callback.py:182-205`; `apis/sharepoint-functions/tests/test_msal_client.py:110-132`; `apis/sharepoint-functions/tests/test_oauth_transaction.py:52-60`
**Issue:** The fakes return the caller-supplied nonce in the flow and the raw caller nonce in `id_token_claims`, and assert `nonceHash == sha256(caller_nonce)`. Real MSAL stores its own raw nonce in the flow and returns its hash in the claims. Because the mocks mirror the implementation rather than the library, the entire suite is green while the live flow is broken (CR-01). This is a test-reliability gap, not a production path.

**Fix:** Add at least one contract test that exercises the installed `msal` flow dict (offline, no token endpoint call) and asserts the raw-nonce/hash relationship, then make the fakes reproduce that behavior.

## Fix disposition (2026-11-19)

All 6 in-scope findings were fixed in atomic commits; optional IN-01 was covered by the CR-01 test changes. Full detail: `14-REVIEW-FIX.md`.

| Finding | Status | Commit | Disposition |
| --- | --- | --- | --- |
| CR-01 | fixed (human verification) | `ad79c03` | Removed caller nonce overwrite and reserved-scope rejection; derive `nonceHash` from MSAL's raw flow nonce and compare the claim directly. Added real-MSAL offline contract test and library-faithful fakes. |
| WR-01 | fixed | `212ebb1` | Public callback now has a sanitized error boundary with allow-listed logs and private no-store responses. |
| WR-02 | fixed (human verification) | `4fb4423` | Refresh mutated cache is re-encrypted with its original key version and persisted best-effort. |
| WR-03 | fixed | `fe69dd1` | Documented functions base URL corrected to `southamerica-east1-podsadministrator`. |
| WR-04 | fixed | `0287863` | Documented the real function callback URL instead of the SPA path. |
| WR-05 | fixed (human verification) | `83a37ff` | Consumed transactions are deleted in the Firestore transaction; TTL policy added on `expiresAt`. |

Residual human checks: supply an MSAL account for silent refresh (1.39.0 no-ops with `account=None`), deploy the Firestore TTL policy, register the exact callback URI in Entra, and run one live OAuth login. No manual UAT was performed; the full SharePoint test suite passes (`217 passed, 1 skipped`).

---

_Reviewed: 2026-11-19T15:10:45Z_
_Reviewer: the agent (gsd-code-reviewer)_
_Depth: standard_
