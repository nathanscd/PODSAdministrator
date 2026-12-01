# Phase 0 Baseline — Native Offline Initiative

- Date: 2026-12-01
- Branch: `feat/native-offline` (created from `main` @ `7300cb8 initial remodulation`)
- Working tree: not clean before this phase. 10 pre-existing modified files were preserved untouched:
  `apps/web/src/components/Assets/{AssetCard,AssetFilters,AssetModal}.tsx`,
  `apps/web/src/components/ui/base/buttons/button.tsx`,
  `apps/web/src/components/ui/button.tsx`,
  `apps/web/src/hooks/useAssets.ts`,
  `apps/web/src/index.css`,
  `apps/web/src/pages/{ActiveControl,ORCAS,PagesDashboard}.tsx`.
- Environment: Node `v24.19.0`, npm `11.17.0`, Firebase CLI `15.36.0` (global), TypeScript `5.9.x`, ESLint `10.0.0`, Vite `7.2.4`.
- Codebase map: `.planning/codebase/` already existed (7 documents, last written 2026-11-17). Per `/gsd-map-codebase` instructions it was **not re-generated**; its age is recorded here and it must be treated as stale for native/offline concerns.

## Commands and results

| Command | Result | Notes |
|---|---|---|
| `npm ci --no-audit --no-fund` | FAIL x2, then PASS | First two attempts: `EPERM unlink node_modules/lightningcss-win32-x64-msvc/lightningcss.win32-x64-msvc.node` (Vite dev server held the binary). User authorized stopping dev server PIDs 1400/24228/12584. Third run: `added 879 packages in 2m`. Warnings: deprecated `tsconfck@3.1.6`; `allow-scripts` pending for `core-js@3.47.0` and `esbuild@0.27.2`. |
| `npx tsc -b apps/web/tsconfig.json --pretty false` | FAIL | `apps/web/tsconfig.json(3,27): error TS5103: Invalid value for '--ignoreDeprecations'` (`"6.0"` is not accepted by the installed TS 5.9). |
| `npx tsc --noEmit -p apps/web/tsconfig.app.json --pretty false` | FAIL | **471 pre-existing errors**. Full output: `%TEMP%/opencode/baseline-tscapp.txt`. Dominant causes: `TS1484` type-only imports under `verbatimModuleSyntax`, `TS6133` unused locals/imports, `TS2307` missing modules (`next/link`, `@/components/ui/gradient-canvas`, `@/components/ui/{badge,card,alert,combobox,button,select,button-group}`), `TS1294` erasable syntax (parameter property), a few type mismatches. This is the lint/typecheck baseline to compare against; no new errors allowed in later phases. |
| `npm run lint --workspace=apps/web` | FAIL | ESLint crashes before analyzing files: `TypeError: Plugin "." not found.` at `apps/web/eslint.config.js:8` (`defineConfig`) with ESLint 10.0.0. 0 file-level lint errors were produced because the config fails to load. |
| `npm run build --workspace=apps/web` | PASS | `✓ built in 32.85s`. Output: `apps/web/dist`. Warnings only: chunks > 500 kB — `index-D4W1siTk.js` 1,194.86 kB (gzip 377.43 kB), `NotesWorkspacePage` 521.32 kB, `xlsx` 487.13 kB, `Comparacao` 474.11 kB, `jspdf` 385.47 kB, `PieChart` 358.83 kB, `html2canvas` 201.04 kB. |
| Frontend unit tests | NONE | No `test` script in `apps/web/package.json`; no Vitest/Testing Library installed. Phase 7 will add them. |
| `npm run api:connectivity:test` | FAIL | `C:\Python314\python.exe: No module named pytest`. Python test suite was not executed; install requirement exists at `apis/connectivity/requirements.txt`. |
| Firebase Emulator Suite | NOT CONFIGURED | No `emulators` block in root `firebase.json` before Phase 0. Global `firebase` CLI 15.36.0 available. Phase 0 adds an emulator config and an `npm run emulators` alias; the emulators were not started during the audit. |
| `git check-ignore` | PASS | `.env` ignored via `*.env`; `podsadministrator-firebase-adminsdk-*.json` ignored both by the specific path and by `*firebase-adminsdk*.json`. No secret values were read, printed or committed. |

## Baseline verdict

- `npm run build` is green and is the only green gate at baseline.
- Typecheck and lint are **already red**; later phases must compare against the counts above (471 TS errors, 0 file-level lint findings because lint cannot start).
- No functional source code was changed in Phase 0; only docs, planning files, emulator config and an npm script alias.
- Baseline blockers/anomalies are mirrored in `.planning/STATE.md` → "Blockers/Concerns".
