# Phase 19 — Plan 19-01 Summary (Wave 1)

**Plan:** 19-01 — Test framework setup + unit tests
**Phase:** 19 — Implementação de Relatório Anual Dinâmico
**Wave:** 1
**Status:** Complete

## Changes Made

- `apps/web/package.json`: Added `vitest`, `@testing-library/react`, `@testing-library/jest-dom`, `jsdom` as devDependencies; added `"test": "vitest run"` and `"test:watch": "vitest"` scripts
- `apps/web/vitest.config.ts`: Created with jsdom environment, test include pattern `src/**/*.{test,spec}.{ts,tsx}`, path alias `@/*` → `./src/*`
- `apps/web/src/setupTests.ts`: Created importing `@testing-library/jest-dom`
- `apps/web/src/hooks/useAMIReport.test.ts`: Created with 38 test cases covering:
  - Year partition (yearStart == ano): 2026 included, 2025 excluded, null/missing handled
  - Win/Loss/Open classification: isWin/isLoss/isOpen substring logic with Portuguese and English terms
  - Null/undefined edge cases: no throws on null/stage/status inputs
  - Six D-09 filters (product, ecosystem, utility, country, kam, technicalSalesGroup): case-insensitive substring matching, combined filters, "all"/empty values, null field handling
  - SCP prohibition: no SCP filter option anywhere

## Verification

- `npx vitest --version` → v3.2.7
- `npm run test` → config loads correctly (no test files yet at setup time)
- `npm run test -- --run src/hooks/useAMIReport.test.ts` → 38/38 tests pass

## Dependencies Honored

- D-02: Year partition = yearStart == ano (no cross-year duplication)
- D-03: SCP excluded from all tests
- D-04: isWin/isLoss/isOpen substring logic reused from existing pattern
- D-09: Six filter dimensions tested (product, ecosystem, utility, country, kam, technicalSalesGroup)
- D-12: Edge cases handled (null/undefined, division-by-zero guards)

## Next

Wave 2: Plan 19-02 — Refactor useAMIReport.ts with year partition, 2025/2026 datasets, metrics, filters, ownerId scoping.
