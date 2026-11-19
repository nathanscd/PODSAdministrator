---
phase: 14-oauth-e-ciclo-de-vida-da-conex-o
plan: 01
subsystem: api
tags: [sharepoint, firebase-functions, status-endpoint, react, settings, oauth]

# Dependency graph
requires: []
provides:
  - Authenticated, private sharepoint_connection_status endpoint with backend-owned status enum
  - Microsoft SharePoint integration card in the Integracoes settings tab
  - AST endpoint guard with a reserved public allow-list for the future OAuth callback
  - Typed public VITE_SHAREPOINT_FUNCTIONS_URL configuration and neutral missing-config fallback
affects: [sharepoint-oauth, integracoes, settings-ui]

# Actuals (#2632) — pairs with the plan's `estimate` to calibrate future estimates.
# Same estimateTokens scale (chars/4 over the realized diff), never a harness token count.
actuals:
  tokens: 16761
  tasks: 2
  commits: 2
plan_head_before: 0a2e881ae6f51b8a4fa1b4dcab42eeff2ca21be6

# Tech tracking
tech-stack:
  added: []
  patterns:
    - Authenticated HTTPS handler with @_authenticated decorator and private JSON/error responses
    - Backend-owned closed status enum; client never infers connection state
    - AST guard deriving authenticated handlers dynamically with a reserved public allow-list
    - Typed import.meta.env access via vite-env.d.ts

key-files:
  created:
    - apis/sharepoint-functions/tests/test_connection_status.py
    - apps/web/src/components/IntegrationsSection.tsx
  modified:
    - apis/sharepoint-functions/main.py
    - apis/sharepoint-functions/tests/test_endpoint_guards.py
    - apps/web/src/components/SettingsModal.tsx
    - apps/web/src/vite-env.d.ts
    - .env.example

key-decisions:
  - "Status is read only from the authenticated backend endpoint; the frontend renders the backend enum verbatim and never infers connection state."
  - "The OAuth callback is reserved as a public endpoint name in the guard, but no public handler is declared yet."
  - "Missing VITE_SHAREPOINT_FUNCTIONS_URL renders a neutral unconfigured message instead of an error or retry loop."
  - "SettingsRow.title was widened to React.ReactNode so the card icon can be rendered with existing local primitives."

patterns-established:
  - "Store failures and unknown persisted statuses degrade to neutral 'problems'/'disabled' payloads with allow-listed private logs."
  - "Endpoint guard tests derive decorator counts from discovered handlers, not hardcoded magic numbers."

requirements-completed: [CONN-01, CONN-06]

# Coverage metadata — no manual UAT per explicit user directive.
coverage:
  - id: D1
    description: "Authenticated private status endpoint returning only the closed connection-status enum"
    requirement: CONN-06
    verification:
      - kind: unit
        ref: "apis/sharepoint-functions/tests/test_connection_status.py#test_connection_status_*"
        status: pass
      - kind: unit
        ref: "apis/sharepoint-functions/tests/test_endpoint_guards.py#test_authenticated_endpoints_matches_discovered_handlers"
        status: pass
    human_judgment: false
  - id: D2
    description: "Microsoft SharePoint card in the Integracoes tab reading status from the backend only"
    requirement: CONN-01
    verification:
      - kind: other
        ref: "npm run web:build"
        status: pass
      - kind: integration
        ref: "apis/sharepoint-functions/tests/test_connection_status.py#test_connection_status_connected_returns_only_backend_fields"
        status: pass
    human_judgment: false
  - id: D3
    description: "Typed VITE_SHAREPOINT_FUNCTIONS_URL declaration and neutral fallback when unset"
    requirement: CONN-01
    verification:
      - kind: other
        ref: "npm run web:build"
        status: pass
    human_judgment: false

# Metrics
duration: 8min
completed: 2026-11-19
status: complete
---

# Phase 14: 14-01 Summary

**Authenticated SharePoint connection-status endpoint and Integracoes settings card with backend-owned enum, guarded handlers, and typed public URL config**

## Performance

- **Duration:** 8 min
- **Started:** 2026-11-19T13:32:48Z
- **Completed:** 2026-11-19T13:40:25Z
- **Tasks:** 2/2
- **Files modified:** 7

## Accomplishments

- Added `sharepoint_connection_status` as an authenticated GET-only HTTPS handler; responses are private and allow-listed, and no token, secret or connection data is persisted in the browser or temp files.
- Added a Microsoft SharePoint card to the Integracoes tab with backend-only status text, read-only switch, skeleton, error/reload and neutral unconfigured fallbacks.
- Tightened endpoint guard tests: dynamic decorator counts, disjoint authenticated/public sets, and a reserved future public callback name.
- Declared `VITE_SHAREPOINT_FUNCTIONS_URL` in `vite-env.d.ts` and `.env.example`; replaced the env cast with typed access.

## Task Commits

Each task was committed atomically:

1. **Task 1: Tracer de integracao SharePoint** - `9f20cad` (feat)
2. **Task 2: Tipagem e documento de ambiente publico** - `a2f722d` (feat)

**Plan metadata:** `docs: 14-01 summary` (final metadata commit on `main`)

## Files Created/Modified

- `apis/sharepoint-functions/main.py` - status handler, status payload helper, endpoint allow-lists.
- `apis/sharepoint-functions/tests/test_connection_status.py` - tests for disabled/connected/problems/unknown/store-failure/private/405/401 responses.
- `apis/sharepoint-functions/tests/test_endpoint_guards.py` - dynamic guard assertions and reserved public callback test.
- `apps/web/src/components/IntegrationsSection.tsx` - new Integrations card component.
- `apps/web/src/components/SettingsModal.tsx` - imports and renders `IntegrationsSection`; widened `SettingsRow.title`.
- `apps/web/src/vite-env.d.ts` - typed `VITE_SHAREPOINT_FUNCTIONS_URL`.
- `.env.example` - documents the public status URL without credentials.

## Decisions Made

- Status origin is exclusively the authenticated backend; the client validates the closed enum and otherwise shows a neutral label.
- The public OAuth callback is reserved in `PUBLIC_ENDPOINTS` but no handler was declared, as planned.
- Missing status URL shows a neutral "Integração não configurada" message with no retry loop.
- Widened `SettingsRow.title` to `React.ReactNode` to use existing local primitives for the card icon.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Endpoint guard assertion rejected the reserved future public callback**
- **Found during:** Task 1 (tracer verification)
- **Issue:** `authenticated | public == discovered handlers` failed because `PUBLIC_ENDPOINTS` intentionally reserves `sharepoint_oauth_callback` before its handler exists.
- **Fix:** Guard now asserts `discovered <= (authenticated | public)` and `authenticated == discovered - public`, preserving the disjointness check.
- **Files modified:** `apis/sharepoint-functions/tests/test_endpoint_guards.py`
- **Verification:** `26 passed, 1 warning` in the Task 1 pytest run; tracer re-run also passed.
- **Committed in:** `9f20cad`

---

**Total deviations:** 1 auto-fixed (1 Rule 1 bug)
**Impact on plan:** Test-only correction required by the plan's own reserved-public-endpoint requirement; no scope creep.

## Issues Encountered

- `npm run web:lint` fails before analyzing source: ESLint 10.0.0 cannot load `apps/web/eslint.config.js` (`TypeError: Plugin "." not found`). The config file was not touched by this plan; `npm run web:build` passes. Logged in `deferred-items.md` as out of scope.
- Tracer feedback gate in auto mode re-ran the full automated verification successfully before expansion.

## User Setup Required

None — the public URL variable is documented in `.env.example` and an unset value degrades neutrally; no manual UAT was performed per explicit directive.

## Next Phase Readiness

- Ready for the OAuth callback and token lifecycle work; the guard already reserves the public callback name.
- No pending blockers from this plan. Lint configuration is a pre-existing infrastructure issue outside plan scope.

---
*Phase: 14-oauth-e-ciclo-de-vida-da-conex-o*
*Completed: 2026-11-19*

## Self-Check: PASSED

- All 9 created/modified files from this plan exist on disk.
- Both task commits (`9f20cad`, `a2f722d`) are present in git history.
- Tracer verification re-run passed (26 backend tests + `npm run web:build`).
