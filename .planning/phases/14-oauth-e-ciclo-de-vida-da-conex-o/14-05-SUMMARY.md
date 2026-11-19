---
phase: 14-oauth-e-ciclo-de-vida-da-conex-o
plan: 05
subsystem: auth
tags: [oauth, sharepoint, msal, firestore, graph, firebase, react, typescript]

requires:
  - phase: 14-oauth-e-ciclo-de-vida-da-conex-o
    provides: "14-04 implemented the authenticated OAuth start and callback flow consumed by this plan."
provides:
  - "Real SharePoint connection status with MSAL silent-token verification and neutral problems mapping"
  - "Authenticated best-effort disconnect that clears the credential envelope and preserves business data"
  - "Credential-blind frontend service and complete settings-card UI for all five connection states"
affects:
  - "SharePoint sync phases and settings UI work that consume the closed connection-status enum"

tech-stack:
  added:
    - "apps/web/src/services/sharepointApi.ts (typed authenticated fetch client)"
  patterns:
    - "No browser persistence or query-string parsing for OAuth material"
    - "MSAL cache decrypted only in backend; frontend receives enum/email/timestamp only"
    - "TDD RED/GREEN commits for backend behavior changes"

key-files:
  created:
    - apps/web/src/services/sharepointApi.ts
    - apis/sharepoint-functions/tests/test_disconnect.py
  modified:
    - apis/sharepoint-functions/main.py
    - apis/sharepoint-functions/oauth.py
    - apis/sharepoint-functions/tests/test_connection_status.py
    - apps/web/src/components/IntegrationsSection.tsx

key-decisions:
  - "Status probing uses acquire_token_silent with the restored encrypted MSAL cache; only known invalid_grant/expired/consent codes become problems."
  - "Unknown tokens, MSAL errors and configuration errors return a neutral payload with no error strings or tenant identifiers."
  - "Disconnect performs best-effort Graph revocation before local cleanup but never blocks on revocation failure."
  - "Disconnect preserves documents, upload metadata and authorship fields while removing Microsoft account fields and the msal-cache-v1 envelope."
  - "Frontend validates the backend authorization URL as HTTPS on the Microsoft authority host before navigation and stores no sensitive value."

patterns-established:
  - "OAuth lifecycle secrets never cross into browser storage, URL, logs or response bodies."
  - "Frontend status rendering normalizes any unknown backend status to a neutral Status indisponível badge."
  - "Destructive disconnect is confirmed through AlertDialog and reported through sonner."

requirements-completed:
  - CONN-01
  - CONN-06
  - CONN-07
  - CONN-08

coverage:
  - id: D1
    description: "Authenticated GET sharepoint_connection_status returns real status with refresh-failure detection"
    requirement: CONN-06
    verification:
      - kind: unit
        ref: "apis/sharepoint-functions/tests/test_connection_status.py#connection status refresh-token contract"
        status: pass
    human_judgment: false
  - id: D2
    description: "Authenticated POST sharepoint_disconnect clears credentials and preserves business data"
    requirement: CONN-07
    verification:
      - kind: unit
        ref: "apis/sharepoint-functions/tests/test_disconnect.py#disconnect lifecycle contract"
        status: pass
    human_judgment: false
  - id: D3
    description: "Credential-blind authenticated frontend service for status, OAuth start and disconnect"
    requirement: CONN-08
    verification:
      - kind: other
        ref: "npm run web:build"
        status: pass
    human_judgment: false
  - id: D4
    description: "Settings card renders loading, error, disabled, disconnected, connected, syncing and problems states with accessible labels"
    requirement: CONN-01
    verification: []
    human_judgment: true
    rationale: "Visual/functional human UAT was explicitly skipped by the user directive; no automated UI assertion covers all seven rendered states."

actuals:
  tokens: 14689
  tasks: 3
  commits: 5
  plan_head_before: 862b8e6522fc4118000571e4483e3fc1c2d28de6

duration: 17min
completed: 2026-11-19
status: complete
---

# Phase 14 Plan 05: OAuth e Ciclo de Vida da Conexão Summary

**Real MSAL-backed SharePoint connection status, best-effort Graph revocation on disconnect, and a credential-blind authenticated settings card covering disabled, disconnected, connected, syncing and problems.**

## Performance

- **Duration:** 17 min
- **Started:** 2026-11-19T11:44:34-03:00
- **Completed:** 2026-11-19T12:00:53-03:00
- **Tasks:** 3/3
- **Files modified:** 6
- **Measured commits:** 5

## Accomplishments

- Moved connection-status evaluation into `oauth.py` and made it verify the encrypted MSAL cache with `acquire_token_silent`, mapping only known refresh/consent failures to `problems` with `reconnect_required`.
- Added `POST sharepoint_disconnect` with verified Firebase identity, best-effort `revoke_sign_in_sessions`, token-envelope deletion and preservation of documents, upload metadata and authorship.
- Added a typed frontend service that uses only `VITE_SHAREPOINT_FUNCTIONS_URL`, Firebase Bearer tokens and fetch, with no browser storage or query-string handling.
- Replaced the placeholder integration card with all seven UX states, approved copy, `AlertDialog` confirmation, sonner feedback, retry/reload actions and accessible status semantics.

## Task Commits

Each task was committed atomically:

1. **Task 1: Status real com mapeamento de problemas** - `ce3e6d3` (test RED)
2. **Task 1: Status real com mapeamento de problemas** - `2e30e95` (feat GREEN)
3. **Task 2: Desconexão segura e best-effort** - `d4d1e13` (test RED)
4. **Task 2: Desconexão segura e best-effort** - `dbc3f1b` (feat GREEN)
5. **Task 3: UX completa do card e serviço frontend** - `71611d0` (feat)

Plan metadata commit: included in the docs commit that records this summary.

## Files Created/Modified

- `apis/sharepoint-functions/oauth.py` - Status evaluation, refresh-failure mapping, disconnect orchestration and token-envelope deletion.
- `apis/sharepoint-functions/main.py` - Status handler delegation and authenticated POST-only disconnect handler.
- `apis/sharepoint-functions/tests/test_connection_status.py` - Contract tests with Firestore/MSAL fakes for real status detection.
- `apis/sharepoint-functions/tests/test_disconnect.py` - Contract tests for credential removal, best-effort revocation and data preservation.
- `apps/web/src/services/sharepointApi.ts` - Typed credential-blind client for status, OAuth start and disconnect endpoints.
- `apps/web/src/components/IntegrationsSection.tsx` - Full connection lifecycle UX with status fallback, confirmation and feedback.

## Decisions Made

- Known MSAL token failures are persisted as `problems`; all other failures remain neutral and are never exposed to the browser.
- Graph revocation is attempted before local cleanup but is non-blocking, so a Microsoft failure cannot strand the local credential link.
- Disconnect removes only the Microsoft credential binding and identity fields; business documents, upload metadata and authorship are untouched.
- The frontend treats `authorizationUrl` as opaque except for HTTPS/Microsoft-host validation and never reads sensitive callback parameters.
- Unknown status values are rendered as `Status indisponível` rather than inferred as connected.

## Deviations from Plan

None - plan executed as written.

## Issues Encountered

- `npm run web:lint` could not complete: ESLint 10.0.0 fails while loading `apps/web/eslint.config.js` with `TypeError: Plugin "." not found`, before any file is analyzed. The config file was not modified by this plan; the same pre-existing issue is already recorded in `deferred-items.md`.
- `npx tsc --noEmit -p apps/web/tsconfig.json` could not run because the repository's installed TypeScript rejects the pre-existing `ignoreDeprecations: "6.0"` value. This was an extra diagnostic, not a plan verification command.
- The plan's human-check was intentionally not executed because the user directive prohibited manual UAT. Automated build and backend tests passed.

## User Setup Required

None - no new external configuration was required for this plan; `VITE_SHAREPOINT_FUNCTIONS_URL` was already defined in `apps/web/src/vite-env.d.ts`.

## Next Phase Readiness

- Backend status and disconnect contracts are green and can be used by SharePoint sync or connection-health work.
- The settings card is ready for end-of-phase human UAT of the seven states and confirmation that no token, cache, code or state appears in browser storage or URL.
- The pre-existing ESLint configuration failure remains outside this plan's scope.

## Self-Check: PASSED

- All six plan-owned source/test files are present on disk.
- The summary file is present on disk.
- All five task commits are present in git history.

---
*Phase: 14-oauth-e-ciclo-de-vida-da-conex-o*
*Completed: 2026-11-19*
