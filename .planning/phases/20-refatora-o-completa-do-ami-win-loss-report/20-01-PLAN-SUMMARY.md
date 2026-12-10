---
phase: 20-refatora-o-completa-do-ami-win-loss-report
plan: 01
subsystem: apps/web (AMI reporting / BI dashboard)
tags: [refactor, bi-dashboard, tracer-slice, ami-win-loss-report]
dependency_graph:
  requires: []
  provides: [apps/web/src/pages/AMIWinLossReport.tsx]
  affects: [apps/web/src/components/Report/AMIBIDashboard.tsx, apps/web/src/hooks/useAMIReport.ts]
tech_stack:
  added: []
  patterns: [React.FC, Tailwind CSS, shadcn/ui, Recharts, Firebase/Firestore, React Context (useAuth/useToast/useLang)]
key_files:
  created: []
  modified: [apps/web/src/pages/AMIWinLossReport.tsx]
decisions:
  - Wire AMIBIDashboard as the primary BI dashboard view in AMIWinLossReport, replacing the ReportPDF A4 print layout; ReportPDF component preserved (not deleted) as print/export fallback
  - Wire all 9 props from useAMIReport: selectedData, teamUsers, teamTitle, isWin/isLoss/isOpen, filterState, setFilter, resetFilters, filtered2025
  - Drop now-unused destructured bindings (data2026/2025, metrics2025, businessStageData, ecosystemData, utilitiesCountData, countryData, priorityData, attentionTable) to satisfy tsconfig.app.json noUnusedLocals
metrics:
  duration_min: 5
  completed_date: 2026-12-10T13:13:58Z
actuals:
  tokens: 605
  tasks: 2
  commits: 1
  plan_head_before: 1d22c1e7078f6d4677a0fde18b290c4d887ca164
commits: 1
status: complete
---

# Phase 20 Plan 01: AMI Win/Loss Report — BI dashboard wiring (tracer slice)

**One-liner:** AMIBIDashboard wired as the primary BI dashboard view in `AMIWinLossReport.tsx`, replacing the ReportPDF A4 print layout while preserving ReportPDF as a fallback, with all 9 props wired from `useAMIReport`.

## What was built

This is the tracer slice: one end-to-end path from the `/AMIWinLossReport` route through `useAMIReport` data into the dashboard component.

**Task 1 (tracer)** — `refactor(20-01): replace ReportPDF with AMIBIDashboard as primary view in AMIWinLossReport page` (commit `fc11b92`):
- Replaced `import { ReportPDF } from '../components/Report/ReportPDF';` with `import { AMIBIDashboard } from '../components/Report/AMIBIDashboard';`.
- Replaced the `<ReportPDF ... />` JSX block with `<AMIBIDashboard opportunities={selectedData} teamUsers={teamUsers} teamTitle="Carteira de oportunidades — visão BI" isWin={isWin} isLoss={isLoss} isOpen={isOpen} filterState={filterState} setFilter={setFilter} resetFilters={resetFilters} filtered2025={filtered2025} />`.
- Added `selectedData`, `teamUsers`, `isLoss`, `isOpen` to the `useAMIReport()` destructuring.
- Removed now-unused bindings (`data2026`, `data2025`, `metrics2025`, `businessStageData`, `ecosystemData`, `utilitiesCountData`, `countryData`, `priorityData`, `attentionTable`) required by `noUnusedLocals`.
- Loading, error, empty states, header, metric cards, and ReportControls left unchanged.
- ReportPDF component preserved on disk as the print/export fallback (not deleted).

**Task 2 (auto, tdd=true)** — verification only, no source modifications (no new commit):
- `npx tsc --noEmit -p apps/web/tsconfig.app.json`: no TypeScript errors mentioning `AMIWinLossReport.tsx` ✓
- `npm run build --workspace=apps/web`: production build green, exit 0 ✓ (`built in 30.33s`)
- `npm --prefix apps/web run lint`: fails at ESLint startup with `Plugin "." not found` — pre-existing flat-config incompatibility documented in the STATE.md baseline; NOT introduced by this phase (no lint config touched). Out of scope per scope boundary.

## Acceptance criteria verification

| Criterion | Status |
|---|---|
| No `import { ReportPDF } from '../components/Report/ReportPDF';` | Pass |
| Contains `import { AMIBIDashboard } from '../components/Report/AMIBIDashboard';` | Pass |
| `<AMIBIDashboard ... />` JSX with all 9 props present | Pass |
| No `<ReportPDF` element remains | Pass |
| Loading/error/empty states, header, metric cards, ReportControls unchanged | Pass |
| tsc: no errors mentioning AMIWinLossReport.tsx | Pass |
| Production build exits 0 | Pass |

## Deviations from Plan

**1. [Pre-existing, out of scope] Lint cannot run (`Plugin "." not found`)**
- **Found during:** Task 2 verification
- **Issue:** `npm --prefix apps/web run lint` fails at ESLint startup (`TypeError: Plugin "." not found` from `@eslint/config-helpers`) before any file is linted. Documented in STATE.md baseline ("lint com falha de configuração (`Plugin "." not found`)").
- **Why out of scope:** Pre-existing environment/config issue, not caused by this phase's changes; no lint-related files were touched. Fixing it would require modifying unrelated build config (Rule 4 architectural territory).
- **Disposition:** Recorded here and in `.planning/WINDOWS.md` (kind: deviation). Formal task verification (tsc scoped to AMIWinLossReport.tsx + production build) passes, so the phase is not blocked.

**2. [Plan-note] Task 2 produced no source commit**
- Task 2 is verification-only; its acceptance criteria are met via tsc + build. No source files were modified, so no Task 2 commit exists. The single plan commit (`fc11b92`) is Task 1's.

## Authentication gates

None — no auth errors encountered during execution.

## Known stubs

None introduced. ReportPDF is intentionally preserved as a live fallback component (not a stub), and no placeholder/TODO/FIXME was added.

## Threat surface scan

No new trust-boundary surface introduced beyond the plan's `<threat_model>`:
- No new network endpoints, auth paths, or file access patterns added.
- No new packages installed (T-20-SC mitigation honored: Phase 20 installs no packages).
- Existing mitigations hold: route guarded by PrivateRoute + Firebase Auth (T-20-01), ownerId-scoped Firestore queries (T-20-02), React auto-escaping with no `dangerouslySetInnerHTML` (T-20-03).
- No threat flags to report.

## Self-check

- [x] `apps/web/src/pages/AMIWinLossReport.tsx` exists and contains AMIBIDashboard wiring
- [x] Commit `fc11b92` present in `git log`
- [x] No `<ReportPDF` element remains; ReportPDF.tsx preserved on disk
- [x] Production build green
- [x] No tracked files deleted by the commit

## Commits

- `fc11b92`: refactor(20-01): replace ReportPDF with AMIBIDashboard as primary view in AMIWinLossReport page
