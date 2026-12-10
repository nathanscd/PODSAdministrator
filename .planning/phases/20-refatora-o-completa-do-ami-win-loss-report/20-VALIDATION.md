---
phase: "20"
slug: "refatora-o-completa-do-ami-win-loss-report"
# status lifecycle: draft (seeded by plan-phase) → validated (set by validate-phase §6)
# audit-milestone §5.5 distinguishes NOT-VALIDATED (draft) from PARTIAL (validated + nyquist_compliant: false) (#2117)
status: draft
nyquist_compliant: false
wave_0_complete: false
created: "2026-12-10"
---

# Phase 20 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | vitest |
| **Config file** | vitest.config.ts |
| **Quick run command** | `npm run test` |
| **Full suite command** | `npm run build --workspace=apps/web && npm run test` |
| **Estimated runtime** | ~60 seconds |

---

## Sampling Rate

- **After every task commit:** Run `npm run lint` and `npx tsc --noEmit`
- **After every plan wave:** Run `npm run build`
- **Before `/gsd-verify-work`:** Full suite must be green
- **Max feedback latency:** ~30 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 20-01-01 | 01 | 1 | REQ-XX | — | Dashboard renders metric cards from useAMIReport data | unit | `npm run test -- --run src/components/Report/AMIBIDashboard.test.ts` | ❌ W0 | ⬜ pending |
| 20-01-02 | 01 | 1 | REQ-XX | — | 4-group structure renders with correct Win/Loss/Open counts | unit | `npm run test -- --run src/components/Report/AMIBIDashboard.test.ts` | ❌ W0 | ⬜ pending |
| 20-01-03 | 01 | 1 | REQ-XX | — | recharts charts render with correct data | unit/visual | `npm run test -- --run src/components/Report/AMIBIDashboard.test.ts` | ❌ W0 | ⬜ pending |
| 20-02-01 | 02 | 2 | REQ-XX | — | Filter applies to dashboard data | unit | `npm run test -- --run src/hooks/useAMIReport.test.ts` | ✅ | ⬜ pending |
| 20-02-02 | 02 | 2 | REQ-XX | — | Year partition (2026 vs 2025) correct | unit | `npm run test -- --run src/hooks/useAMIReport.test.ts` | ✅ | ⬜ pending |
| 20-02-03 | 02 | 2 | REQ-XX | — | Win/Loss/Open classification correct | unit | `npm run test -- --run src/hooks/useAMIReport.test.ts` | ✅ | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

---

## Wave 0 Requirements

- [ ] `src/components/Report/AMIBIDashboard.test.ts` — stubs for dashboard metric card tests
- [ ] `src/components/Report/AMIBIDashboard.test.ts` — group structure test stubs
- [ ] `src/components/Report/AMIBIDashboard.test.ts` — chart rendering test stubs
- [ ] Existing infrastructure covers Phase 19-derived requirements (year partition, classification, filters)

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Dashboard renders correctly in browser | REQ-XX | Visual layout and chart interactivity require DOM rendering | Navigate to `/AMIWinLossReport`, verify metric cards and charts display with real data |
| Filter chips update dashboard charts | REQ-XX | Requires user interaction verification | Apply each filter dimension, verify charts update to reflect filtered data |
| Year toggle (2026/2025/all) switches data | REQ-XX | Requires visual confirmation of data switching | Switch year filter, verify dashboard data changes accordingly |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 30s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** {pending / approved YYYY-MM-DD}
