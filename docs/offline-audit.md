# Offline / Native Readiness Audit — Phase 0

- Date: 2026-12-01
- Scope: `apps/web` (React SPA). Paths below are relative to `apps/web/` unless noted.
- Method: static grep/global search over `src/**/*.{ts,tsx}`, `index.html`, `package.json`, root `firebase.json`, `firestore.rules`, `firestore.indexes.json`, `.gitignore`, `.env.example`. No production Firestore access; no emulator traffic yet.
- Companion documents: `docs/offline-matrix.md`, `.planning/baseline.md`.

## 1. Firebase initialization and Auth

| Finding | Evidence | Impact |
|---|---|---|
| Single Firestore/Auth init today, but no persistence configured | `src/firebase.ts:1-3` (`initializeApp`, `getFirestore`, `getAuth`), `src/firebase.ts:15-17` (`const app`, `db`, `auth`) | 43 files import `db`/`auth` from this module. There is no `initializeFirestore(...)`, no `persistentLocalCache`, no `persistentMultipleTabManager`, no `initializeAuth`, no `setPersistence`. Offline cache is currently whatever the SDK defaults to (none guaranteed in WebViews). |
| No duplicate init in `core/services/firebaseService.ts` | `src/core/services/firebaseService.ts:1` re-exports usage via `import { db } from "../../firebase"`; writes at `:6,22`, one-shot reads at `:11,16` | Consolidation target for `core/data/firebase.ts` is straightforward: keep `src/firebase.ts` as a re-export. |
| Auth reads are cache-unsafe one-shot reads | `src/repositories/AuthRepository.ts:8,27,36,42,48`; `src/services/AuthService.ts:14,34`; `src/contexts/AuthContext.tsx:43-79` | `onAuthStateChanged` awaits `getOrCreateUserProfile()`, which awaits `getDoc` + 4 `getDocs` before `setLoading(false)`. Offline with cold cache this can reject at `:67` and leave `loading` state dependent on SDK cache behavior; risk of long spinner/offline failure. |
| Two auth providers / identity sources | `src/contexts/AuthContext.tsx:28` and `src/core/providers/AuthProvider.tsx:17` (legacy wrapper around `useAuth`) | Already flagged in `.planning/STATE.md` (v2.0). Must not be consolidated in Phase 0. |
| Sign-in is e-mail/password only | `src/pages/Auth/LoginPage.tsx:2,53`; `RegisterPage.tsx:2,53`; `ForgotPasswordPage.tsx:2,38` | No `signInWithPopup`, `signInWithRedirect`, `GoogleAuthProvider` anywhere. The Google/Microsoft/GitHub buttons at `LoginPage.tsx:170-190` have no `onClick` and are decorative; they also contain hardcoded English strings (i18n baseline debt). Section 11 Google-login decision is **not required yet** — it becomes required only if those buttons are to be enabled. |
| No Storage usage | No import of `firebase/storage`, no `getStorage(` in `src` | Storage outbox is not currently needed; Drive/SharePoint/fileStorage APIs are external HTTP (see §4). |
| No transactions | `runTransaction` — 0 matches | No transaction removal work needed; `writeBatch` already used in `components/CsvImporter.tsx:3`, `components/DatabaseCleaner.tsx:2`, `pages/TaskTrackerDashboard.tsx:2`. |

### Write / read patterns (full grep inventory)

One-shot reads (`getDoc`/`getDocs`, 20 occurrences) — offline these return cache only:

```
components/DatabaseCleaner.tsx:20
core/services/firebaseService.ts:11,16
hooks/useOpportunities.ts:137
hooks/usePageCustomization.ts:20
hooks/usePages.ts:35
hooks/useTestbook.ts:31
hooks/useTestbookContent.ts:28,75,130,137
pages/TaskTrackerDashboard.tsx:150
pages/TestbookEditor.tsx:84
repositories/AuthRepository.ts:8,27,36,42,48
repositories/BaseRepository.ts:29,38
```

`await` on Firestore writes (65 occurrences in 24 files) — offline the promise resolves only after server acknowledgement, so awaiting in UI handlers can block:

```
components/Modals.tsx:144
core/services/firebaseService.ts:6,22
hooks/useAdminUsers.ts:49,72,88,101
hooks/useAMIReport.ts:387
hooks/useAssets.ts:185,193,214,245,263,278
hooks/useDashboard.ts:109,136,141
hooks/useNotifications.ts:123
hooks/useOpportunities.ts:94,110,121,149
hooks/useOptions.ts:27,31,38,46,49
hooks/usePageCustomization.ts:41
hooks/usePageMutations.ts:8,17,29
hooks/usePages.ts:85,122,126
hooks/useTestbook.ts:88,106,125,147
hooks/useTestbookContent.ts:89,98,143,161
hooks/useWorkspace.ts:222,251,254,284,311
pages/ProfilePage.tsx:83
pages/SampleControl.tsx:28,48
pages/TaskTrackerDashboard.tsx:113,132
pages/TaskTrackerPages.tsx:43,60,67,90
pages/TodoDashboard.tsx:27,63
repositories/AuthRepository.ts:17,22
repositories/BaseRepository.ts:43,54,66
utils/notificationSystem.ts:16
utils/systemLogger.ts:9
```

Realtime listeners exist (`onSnapshot`: 41 occurrences in 20 files) and are the right foundation for optimistic UI: `hooks/useTodo.ts:2`, `hooks/useWorkspace.ts`, `hooks/useOpportunities.ts`, `hooks/useAssets.ts`, `hooks/useTestbookContent.ts`, `hooks/useSimcardOperations.ts:2`, `components/NotificationListener.tsx:2`, `pages/SampleControl.tsx:4`, `pages/TaskTrackerDashboard.tsx:2`, etc.

## 2. Connectivity / sync status

- No `navigator.onLine`, `online`/`offline` listeners, `hasPendingWrites`, `fromCache`, `waitForPendingWrites`, `enableNetwork`/`disableNetwork`, or sync state anywhere in `src` (0 matches).
- `src/components/common/ConnectionIcons.tsx:1-31` is **not** a connection-status component: it only exports `IconGoogle`, `IconMicrosoft`, `IconGithub` (used at `pages/Auth/LoginPage.tsx:16`). It can be reused as icon assets but not extended as a sync indicator without changing its responsibility; prefer new `components/sync/*` composed with `components/ui/status-badge.tsx`, `alert.tsx`, `tooltip.tsx`, `sonner.tsx`.
- `src/utils/systemLogger.ts:1-15` logs to the `system_logs` Firestore collection with `await addDoc` — offline logging currently blocks and queues its own write; needs a local buffer + safe flush design.

## 3. Rejected writes and security rules

`firestore.rules` (root) denies all client writes to: `chipAssignments`, `chipAssignmentHistory`, `manualSimcards`, `datatemInventory`, `datatemSyncState`, `datatemIntegration`, `sharepointAuditLog`, `sharepointOAuthTransactions`, `sharepointQueue`, `sharepointRateLimits`, `sharepointSettings`, `sharepointFiles`, `sharepointTokens`. These will be rejected by the server during sync; the app currently has no `onSnapshot` metadata error handling or "problem changes" UI.

Reads/writes allowed for `signedIn()` include `opportunities`, `assets`, `chips`, `samples`, `testbooks` (+ `/modules`), `workspaces`, `users`, `pages`, `quickTasks`, `taskTrackers`, `notifications`, `settings`, `system_logs`, `system_updates`, `companies`, `departments`, `teams`, `monthly_reports`, `personalEvents`, `reservations`, `pageCustomizations`, `daily_goals`, `app_versions`.

`firestore.indexes.json` has 4 indexes and 1 TTL override, all for sharepoint/datatem collections. No index change is proposed in Phase 0. Any future change must be shown to the user first.

## 4. Network / external APIs (class C candidates)

`fetch` call sites (17 in `src`, listed): `hooks/useETLResearch.ts:31,74,80`; `hooks/useSampleControl.ts:51,68,87,109,122`; `services/DatatemService.ts:81`; `services/fileStorageApi.ts:141,182,202`; `services/googleDriveApi.ts:81`; `services/sharepointApi.ts:95`; `services/sharepointDocumentsApi.ts:174,216,257`.

Axios: `components/Dashboard.tsx:21,29` (`http://localhost:8000/datasets`, dev-only endpoint).

Hardcoded/external URLs in source: `pages/ORCAS.tsx:21,27,33,39,45` (five raw HTTP IPs embedded in iframes), `pages/Initial.tsx:115` and `components/Dashboard/DashboardQuickLinks.tsx:41` (SharePoint links), `pages/Templates.tsx:13` (SharePoint links), `pages/SampleControl.tsx:254` (Forms), `services/DatatemService.ts:12` (fallback Render URL), `hooks/useETLResearch.ts:6` (fallback Render URL), `components/ui/application/app-navigation/base-components/nav-account-card.tsx:33,40` and `components/ui/base/badges/badges.tsx:302` (remote avatar/flag images).

AI/Chat: `contexts/AIContext.tsx` only manages an `isOpen` flag; `components/NexusChat.tsx:41` returns a hard-coded demo response (`"Esta é uma resposta de demonstração."`). No real LLM call exists today. `ChatFullscreen.tsx` should still be audited at Phase 1 for embedded external content.

`VITE_*` usages (public config only; no secret keys): `services/sharepointDocumentsApi.ts:119`, `services/sharepointApi.ts:61`, `services/googleDriveApi.ts:47`, `services/fileStorageApi.ts:65` (`VITE_SHAREPOINT_FUNCTIONS_URL`); `services/DatatemService.ts:12` (`VITE_DATATEM_API_URL`); `hooks/useETLResearch.ts:6` (`VITE_ETL_API_URL`). `.env.example` explicitly prohibits secret `VITE_*` keys (line 69). `.env` and service-account JSON are gitignored (see baseline).

## 5. Local storage

- `hooks/usePersistentState.ts:7,16` — `localStorage` get/set (generic hook).
- `components/WelcomeNotificationModal.tsx:26,50,63,73` — `localStorage` for `lastSeenVersion` / `lastNotificationPopupDate`.
- No `sessionStorage`, `navigator.storage.persist()`, service worker or `indexedDB` direct use found. Firestore's own IndexedDB cache will be new in Phase 1 and must not be cleared by "fixes".

## 6. Files, downloads and PDF worker

| Finding | Evidence |
|---|---|
| Downloads use `jsPDF.save()` (browser `a.download` internally) | `hooks/useAMIReport.ts:449`, `hooks/useComparison.ts:438`, `hooks/useTestbookPDF.ts:101`, `utils/reportExporter.ts:215`, `pages/TaskTrackerPages.tsx:165` |
| Blob + object URL downloads | `components/DocumentEditorMenubar.tsx:109,116`; `services/sharepointDocumentsApi.ts:280`; `pages/PresentationsPage.tsx:189-190`; `pages/SpreadsheetsPage.tsx:208-209`; `components/WorkspaceWithFilesPage.tsx:49,54` |
| External navigation via `window.open` | `pages/Initial.tsx:434`; `pages/DocumentsPage.tsx:303`; `pages/SpreadsheetsPage.tsx:209`; `pages/PresentationsPage.tsx:190`; `components/Dashboard/DashboardQuickLinks.tsx:125`; `components/Opportunities/OpportunityFormSections.tsx:337` |
| Print | `components/DocumentEditorMenubar.tsx:137` (`window.print()`) |
| **pdfjs worker from CDN** | `hooks/useComparison.ts:8` sets `GlobalWorkerOptions.workerSrc` to `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${version}/pdf.worker.min.mjs` — will fail offline and violates the no-CDN rule. Must be bundled locally in Phase 2. |
| No native imports | `@tauri-apps/*` / `@capacitor/*` — 0 matches in `src`, `index.html`, `package.json`. |

## 7. Assets, fonts and case sensitivity

- `index.html:8-10` loads Google Fonts (`fonts.googleapis.com`, `fonts.gstatic.com`) — CDN dependency, offline violation. `@fontsource-variable/geist` is already installed (`apps/web/package.json:17`).
- `pages/SalesEngineering/SESampleControl.tsx:76` injects `@import url('https://fonts.googleapis.com/css2?family=Syne...')` — second CDN dependency.
- `index.html:6` viewport lacks `viewport-fit=cover` (needed for Android safe areas).
- Case-sensitive path audit compared every quoted `*.png` reference under `src` against `public/`. Results:
  - **Case mismatch:** `components/Report/ReportPDF.tsx:249` references `/Latam Map.png`; disk has `LATAM Map.png`.
  - **Missing assets:** `/grid-pattern.png` (`components/NexusChat.tsx:157`), `/Logo-Hexing.png` (`components/Report/ReportPDF.tsx:57`, `components/Report/pdf/PDFPrimitives.tsx:10`).
  - **Missing pantheon images** (12 distinct paths, referenced from `pages/testbooks/PantheonTestbook.tsx:180,185,229,289,345,380,432,514,535,572,589,638,667,701`): `alarmes.png`, `alterar_lcd.png`, `config_parametros.png`, `current_tariff.png`, `daily_template.png`, `data_hora.png`, `holiday_template.png`, `leitura_lcd.png`, `leitura_parametros.png`, `relatorios.png`, `status_rele.png`, `weekly_template.png`. Disk contains only 11 files in `public/testbooks/pantheon/`; several are already broken on web.
  - All `/testbooks/Streetlight/*` references match disk case exactly. `routes/index.tsx:39` imports `../pages/testbooks/Streelight` (typo in the source filename, not in an asset path) — do not rename in Phase 0.
  - `public/AMI Report.png` exists but is not referenced in `src`.
  - Fix references (or supply missing files) in Phase 2; case-sensitive shells (Android/CI) will otherwise break where Windows did not.

## 8. Duplications and naming collisions

| Item | Evidence | Decision |
|---|---|---|
| Two `BaseRepository` classes | `src/repositories/BaseRepository.ts:16` (used by no other file — 0 subclasses found) vs `src/core/repositories/BaseRepository.ts:8` (extended by `core/repositories/pageRepository.ts:4`, `workspaceRepository.ts:4`). The legacy one uses `BaseEntity` from `shared/types`; the core one wraps `firebaseService`. | Consolidation touches >5 files? Currently only 2 subclasses + service + legacy file; still defer to Phase 1 with tests, per Section 11 rule. |
| `core/services/firebaseService.ts` vs `src/firebase.ts` | Both touch Firestore; only `firebase.ts` initializes it. | Safe to make `src/firebase.ts` a re-export from `core/data/firebase.ts` in Phase 1. |
| Auth provider duplication | `contexts/AuthContext.tsx:28` + `core/providers/AuthProvider.tsx:17`; the latter is a thin wrapper. | Already a known v2.0 concern; not in Phase 0 scope. |
| `platform` naming collision | `core/providers/PlatformProvider.tsx`, `core/types/platform.ts`, `core/services/platformService.ts`, `core/engine/pageEngine.tsx`, `core/registry/*`, `modules/*` are about pages/widgets, not OS. | Confirmed: new OS layer must be `core/runtime/`; no conflict today (no `src/core/runtime/` exists). |
| Existing sync-related component | `components/common/ConnectionIcons.tsx` is social icons, not connectivity. | New `components/sync/*` is required. |

## 9. Rules / planning conflict

`.planning/PROJECT.md:51` and `.planning/REQUIREMENTS.md:20` (SEC-09, marked `[x]`) currently state that persistence is restricted to Firestore/R2 with **no** IndexedDB/localStorage/browser cache. The new scope explicitly requires Firestore `persistentLocalCache` (IndexedDB) plus local writes. This is a deliberate supersession by the user's new decisions, not a Phase 0 code change. It must be recorded at the next milestone boundary in `PROJECT.md`/`REQUIREMENTS.md` before Phase 1 edits storage behavior. No `firestore.rules` or index change was made.

## 10. .gitignore verification

`.gitignore` (root) currently covers `node_modules`, `dist`, `.env` (`*.env`, `.env.*`, `!.env.example`), `*firebase-adminsdk*.json` and the named service-account JSON. It does **not** yet cover `src-tauri/target/`, `android/app/build/`, `*.tsbuildinfo`, keystores or local `gradle.properties`. Those patterns must be added when the shells are introduced (Fases 4/5) and are verified again in Definition of Done. A generated `apps/web/tsconfig.tsbuildinfo` from the baseline `tsc -b` run was removed and was not committed.

## 11. Emulator setup added in Phase 0

- Root `firebase.json`: added an `emulators` block for `auth` and `firestore` (plus UI). No Storage emulator (no `firebase/storage` usage).
- Root `package.json`: added `"emulators": "firebase emulators:start --only auth,firestore --project demo-podsadministrator"` while preserving the existing `firebase:emulators` script. The `demo-` project prefix prevents accidental use of the production project.
- Emulators were **not started** during this audit; Phase 1 UAT must run against them only.
