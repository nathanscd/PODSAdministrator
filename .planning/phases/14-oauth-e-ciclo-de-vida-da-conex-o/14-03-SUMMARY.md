---
phase: 14-oauth-e-ciclo-de-vida-da-conex-o
plan: 03
subsystem: security
tags: [msal, microsoft-graph, oauth, pkce, token-cache, secrets, dependency-gate, fail-closed]

# Dependency graph
requires:
  - phase: 14-02
    provides: "Explicit human approval of msal==1.39.0, closing the blocking-human package-legitimacy gate"
  - phase: 13
    provides: "Fail-closed config, Secret Manager secret resolution and AES-256-GCM envelope for the encrypted cache"
provides:
  - "msal==1.39.0 declared as the single new runtime dependency"
  - "Exact HTTPS redirect URI and Microsoft tenant allowlist as required non-secret identifiers"
  - "msal_client.py: sole production MSAL importer with form_post flow, code redemption, silent acquisition and serializable cache"
  - "graph_client.py: minimal GET /me and POST /me/revokeSignInSessions with Bearer-only auth, timeout and sanitized errors"
  - "Mock-only test suite covering scopes, authority, cache round-trip, Graph mapping and import isolation"
affects: [plan-14-04, plan-14-05, sharepoint-oauth, package-supply-chain]

# Actuals (#2632) — estimateTokens scale (chars/4 over the realized diff).
actuals:
  tokens: 7024
  tasks: 3
  commits: 5
plan_head_before: a152e83810dafa21674e9ff07e8bdc59d5370362

# Tech tracking
tech-stack:
  added:
    - "msal==1.39.0 (approved in 14-02, added only here, installed into backend venv for tests)"
  patterns:
    - "Single production importer per outbound SDK (msal_client.py for MSAL; graph_client.py for Graph)"
    - "Serializable in-memory token cache returned as a string for the Phase 13 crypto envelope to encrypt in 14-04"
    - "Fail-closed identifier validation with errors carrying environment names only"
    - "TDD RED (test) then GREEN (feat) atomic commits per TDD task"

key-files:
  created:
    - apis/sharepoint-functions/msal_client.py
    - apis/sharepoint-functions/graph_client.py
    - apis/sharepoint-functions/tests/test_msal_client.py
  modified:
    - apis/sharepoint-functions/requirements.txt
    - apis/sharepoint-functions/config.py
    - apis/sharepoint-functions/tests/conftest.py
    - apis/sharepoint-functions/tests/test_config_secrets.py
    - .env.example

key-decisions:
  - "Authority is built only from settings.ms_tenant_id and the client credential only from secret_provider.get_client_secret(settings); no handler-supplied credential is accepted (T-14-08)."
  - "D-05 scopes remain exactly Files.ReadWrite, Sites.Read.All and offline_access; no directory or app-only scope was added."
  - "The caller-supplied nonce is carried in the returned flow dict because msal 1.39.0's initiate_auth_code_flow has no nonce parameter; MSAL still owns PKCE generation."
  - "Serialization uses msal.SerializableTokenCache, not msal.TokenCache: in the pinned 1.39.0 the latter has no serialize/deserialize methods."
  - "No OAuth handler was registered and main.py was not modified; this plan delivers only libraries and testable contracts."
  - "STATE.md and ROADMAP.md were intentionally not written by this executor — the orchestrator owns those files."

patterns-established:
  - "Outbound Microsoft traffic is confined to msal_client.py and graph_client.py; both are import-safe with no network at import time."
  - "No logging, filesystem, sqlite, pickle, tempfile or browser storage in either client; errors are sanitized status/code strings."
  - "Graph responses are projected onto an exact three-field profile so extra claims never cross the trust boundary."

requirements-completed: [CONN-02, CONN-05, CONN-08]

# Coverage metadata
coverage:
  - id: D1
    description: "Approved msal==1.39.0 dependency and fail-closed redirect URI / tenant allowlist identifiers"
    requirement: CONN-02
    verification:
      - kind: unit
        ref: "apis/sharepoint-functions/tests/test_config_secrets.py#test_oauth_identifiers_missing_report_names_only"
        status: pass
      - kind: unit
        ref: "apis/sharepoint-functions/tests/test_config_secrets.py#test_invalid_redirect_uri_fails_closed"
        status: pass
      - kind: other
        ref: "apis/sharepoint-functions/requirements.txt contains exactly one msal==1.39.0 runtime line"
        status: pass
    human_judgment: false
  - id: D2
    description: "Isolated MSAL client with exact scopes, form_post flow, redemption, silent acquisition and cache round-trip"
    requirement: CONN-05
    verification:
      - kind: unit
        ref: "apis/sharepoint-functions/tests/test_msal_client.py#test_scopes_are_exact_delegated_triplet"
        status: pass
      - kind: unit
        ref: "apis/sharepoint-functions/tests/test_msal_client.py#test_cache_round_trip_uses_serializable_cache"
        status: pass
      - kind: unit
        ref: "apis/sharepoint-functions/tests/test_msal_client.py#test_msal_import_is_isolated_to_msal_client"
        status: pass
    human_judgment: false
  - id: D3
    description: "Minimal Graph client with Bearer-only calls, explicit timeout and sanitized failures"
    requirement: CONN-08
    verification:
      - kind: unit
        ref: "apis/sharepoint-functions/tests/test_msal_client.py#test_get_me_requests_exact_endpoint_with_bearer_and_timeout"
        status: pass
      - kind: unit
        ref: "apis/sharepoint-functions/tests/test_msal_client.py#test_revoke_failure_is_best_effort_and_sanitized"
        status: pass
      - kind: other
        ref: "npm run web:build"
        status: pass
    human_judgment: false
  - id: D4
    description: "No real Microsoft credentials, tokens, code, state or cache plaintext used or persisted during this plan"
    requirement: null
    verification: []
    human_judgment: true
    rationale: "Absence of real credentials and of secret exposure in logs/URLs/temp files is a process and audit fact; mocks and source scans bound the code surface but a human owns the operational sign-off."

# Metrics
duration: 12min
completed: 2026-11-19
status: complete
---

# Phase 14: Plan 03 — Base Técnica OAuth MSAL/Graph Summary

**Approved `msal==1.39.0` plus fail-closed OAuth identifiers, an isolated MSAL adapter with serializable cache, and a minimal secret-blind Graph client — all mock-tested with no handler, no secrets and no changes to `main.py`**

## Performance

- **Duration:** 12 min
- **Started:** 2026-11-19T13:47:00Z
- **Completed:** 2026-11-19T13:58:53Z
- **Tasks:** 3/3
- **Files changed:** 8 (3 created, 5 modified)
- **Commits:** 5 (measured from the per-plan ledger base)

## Accomplishments

- Added exactly `msal==1.39.0` to the runtime block of `requirements.txt` under the explicit human approval recorded in 14-02; no other package or lockfile was introduced.
- Added `ms_redirect_uri` and `ms_allowed_tenant_ids` to `SharePointSettings`, populated from `SHAREPOINT_MS_REDIRECT_URI` and `SHAREPOINT_MS_ALLOWED_TENANTS` with whitespace stripped, and made `require_identifiers()` fail closed with names only (rejecting http, wildcard and empty callbacks).
- Created `msal_client.py` as the only production MSAL importer: tenant-derived authority, Secret Manager credential, exact D-05 scopes, `form_post` flow, code redemption, silent acquisition and serialized cache — with no logging or persistence.
- Created `graph_client.py` with only `get_me` and `revoke_sign_in_sessions`: fixed `graph.microsoft.com` host, Bearer-only auth, explicit timeout, three-field response projection and status-only errors.
- Built a fully mocked test module covering scopes, authority, flow, redemption, silent errors, cache round-trip, import isolation, Graph transport and the no-filesystem/no-logging guard.

## Task Commits

Each task was committed atomically; TDD tasks carry RED then GREEN commits:

1. **Task 1 — Configuração e dependência aprovada** — `1fef2fb` (`chore`)
2. **Task 2 — Cliente MSAL isolado e cache serializável** — `d486507` (`test`, RED) and `e4d4a25` (`feat`, GREEN)
3. **Task 3 — Cliente Graph mínimo e cego a segredos** — `1da3c0c` (`test`, RED) and `0e0cf80` (`feat`, GREEN)

RED evidence: Task 2 failed collection with `ModuleNotFoundError: No module named 'msal_client'`; Task 3 failed with `ModuleNotFoundError: No module named 'graph_client'`. GREEN runs passed.

## Verification Performed

| Command | Result |
|---------|--------|
| `pytest -q test_config_secrets.py test_no_temp_persistence.py` | 22 passed, 1 pre-existing deprecation warning |
| `pytest -q test_msal_client.py test_no_temp_persistence.py` | 14 passed |
| `pytest -q test_msal_client.py test_no_temp_persistence.py test_endpoint_guards.py && npm run web:build` | 26 passed; Vite build succeeded |

Plan-level checks: no `VITE_` credential added, `main.py` untouched, no OAuth handler registered, no new lockfile, no real credential/token/network call in any test, and no untracked artefact from this plan.

## Files Created/Modified

- `apis/sharepoint-functions/requirements.txt` — added the single approved `msal==1.39.0` runtime line.
- `apis/sharepoint-functions/config.py` — new OAuth identifiers, comma parsing and fail-closed redirect validation.
- `apis/sharepoint-functions/tests/conftest.py` — `fake_settings` now supplies a synthetic HTTPS callback and tenant allowlist.
- `apis/sharepoint-functions/tests/test_config_secrets.py` — added missing-name, normalization, invalid-redirect and valid-redirect cases.
- `.env.example` — documented the two non-secret OAuth identifiers; no secret value in that section.
- `apis/sharepoint-functions/msal_client.py` — created; sole MSAL production importer.
- `apis/sharepoint-functions/graph_client.py` — created; minimal Graph adapter.
- `apis/sharepoint-functions/tests/test_msal_client.py` — created; all MSAL and Graph mock tests.

## Decisions Made

- Kept MSAL and Graph traffic behind two small adapters so 14-04 can inject mocks and keep `main.py` free of outbound clients.
- Used `msal.SerializableTokenCache` because the pinned 1.39.0 `TokenCache` has no serialization methods; the cache remains in memory and is returned as a string for 14-04 to encrypt with the Phase 13 envelope.
- Carried the supplied `nonce` in the flow dictionary since MSAL 1.39.0 does not accept a `nonce` argument; PKCE remains MSAL-owned.
- Scoped requirement completion to CONN-02, CONN-05 and CONN-08 foundation only — this plan creates no public endpoint.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Version-correct API] Used `msal.SerializableTokenCache` instead of `msal.TokenCache`**
- **Found during:** Task 2 (MSAL client GREEN)
- **Issue:** The plan's interface note names `TokenCache.serialize/deserialize`, but introspection of the approved pinned `msal==1.39.0` showed `msal.TokenCache` has neither method; only `msal.SerializableTokenCache` does.
- **Fix:** Construct `msal.SerializableTokenCache()` and serialize/deserialize through it; kept a direct reference on the client via a dedicated attribute (MSAL exposes no public cache accessor).
- **Files modified:** `apis/sharepoint-functions/msal_client.py`, `apis/sharepoint-functions/tests/test_msal_client.py`
- **Verification:** Cache round-trip test passes; import-isolation test passes.
- **Committed in:** `e4d4a25`

**2. [Rule 1 - Contract adaptation] Nonce carried in flow dict**
- **Found during:** Task 2 (MSAL client GREEN)
- **Issue:** `msal 1.39.0` `initiate_auth_code_flow` has no `nonce` parameter, but the plan's contract requires accepting one.
- **Fix:** The function accepts `nonce` and attaches it to the returned flow dictionary for 14-04 to persist and validate; no nonce is written to logs, temp files or VCS.
- **Files modified:** `apis/sharepoint-functions/msal_client.py`
- **Verification:** Flow test asserts the returned `nonce` field and PKCE metadata.
- **Committed in:** `e4d4a25`

**3. [Rule 1 - Test guard] Corrected source-scan false positives**
- **Found during:** Task 1 and Task 3
- **Issue:** Initial tests asserted tenant deduplication (not required by the spec) and scanned raw source text, matching the word "logging" inside a docstring.
- **Fix:** Normalized the test input to exercise whitespace stripping only, and changed the guard to match real import/call patterns instead of prose.
- **Files modified:** `apis/sharepoint-functions/tests/test_config_secrets.py`, `apis/sharepoint-functions/tests/test_msal_client.py`
- **Verification:** All 26 backend tests pass.
- **Committed in:** `1fef2fb`, `0e0cf80`

---

**Total deviations:** 3 auto-fixed (Rule 1). **Impact on plan:** All three were correctness adaptations to the pinned MSAL API and to test precision; no scope creep, no new dependency and no weakening of the security boundary.

## Authentication Gates

None in this plan. The 14-02 `blocking-human` package gate was already closed by the operator's explicit approval; this plan only added the authorized `msal==1.39.0` entry and installed it into the local venv for tests. No Microsoft credential was available or used.

## Issues Encountered

None blocking. The Vite build emitted its pre-existing chunk-size and `/grid-pattern.png` warnings; the build itself succeeded. No unrelated user-owned file was staged or modified by this executor.

## User Setup Required

None — configuration identifiers added to `.env.example` are non-secret references only; real values remain in Secret Manager / deployment configuration for later plans.

## Next Phase Readiness

- Ready for 14-04 to consume `msal_client`/`graph_client`: encrypt `serialized_cache` with the Phase 13 AES-256-GCM envelope, validate `tid` against `ms_allowed_tenant_ids`, and implement the OAuth start/callback handlers with the callback marked as the documented public-handler exception.
- `acquire_token_silent` and `revoke_sign_in_sessions` are available for 14-05 problem mapping.
- No blockers introduced. D-01, D-03, D-05, D-07, D-16 and D-17 remain honored.

---
*Phase: 14-oauth-e-ciclo-de-vida-da-conex-o*
*Completed: 2026-11-19*

## Self-Check: PASSED

- All three created files exist on disk (`msal_client.py`, `graph_client.py`, `test_msal_client.py`), along with this SUMMARY.
- All five measured commits (`1fef2fb`, `d486507`, `e4d4a25`, `1da3c0c`, `0e0cf80`) are present in `git log`.
- `commits: 5` matches `git rev-list --count` from `plan_head_before` (`a152e83810dafa21674e9ff07e8bdc59d5370362`).
- Final verification passed: 26 backend tests and `npm run web:build`; no `VITE_` credential, no `main.py` change, no OAuth handler, no lockfile and no untracked build artefact from this plan.
