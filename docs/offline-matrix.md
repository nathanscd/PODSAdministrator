# Offline Capability Matrix — Phase 0

Classification legend:
- **A — Offline completo**: reads from Firestore cache and writes locally; syncs when connectivity returns.
- **B — Offline somente leitura**: cached reads only; writes blocked with clear message (rules deny client writes).
- **C — Somente online**: depends on external HTTP/API; shows the standard "unavailable offline" state instead of a raw error.
- **A\***: class A **after** a Phase 1/2 fix listed in the row (persistence, export path, asset case, etc.).

Source: `src/routes/index.tsx`, `src/components/navigation/navConfig.ts`, `firestore.rules`, imports/hooks found in `docs/offline-audit.md`. This is a Phase 0 proposal; each row must be confirmed with emulator + browser UAT in Phase 1.

## Rotas e navegação

| Rota / módulo | Classe | Evidência e ajuste necessário |
|---|---|---|
| `/login`, `/register`, `/forgot-password` | A\* | E-mail/senha via Firebase Auth (`LoginPage.tsx:53`, `RegisterPage.tsx:53`, `ForgotPasswordPage.tsx:38`). Needs explicit Auth persistence + cache-first profile (Phase 1). Social buttons are decorative (`LoginPage.tsx:170-190`). |
| `/` (Initial / dashboard) | A\* | `pages/Initial.tsx:42,59` uses `onSnapshot` + `db`; quick links include external SharePoint (`Initial.tsx:115`) → those links are C. |
| `/profile` | A\* | `pages/ProfilePage.tsx:7-9` Auth + Firestore writes at `:83`. |
| `/documentos` (PagesDashboard), `/page/:pageId` (NotesWorkspacePage), `/templates`, `/workspace`, `/workspace/:id` | A\* | `hooks/usePages.ts`, `usePageMutations.ts`, `usePageCustomization.ts`, `useWorkspace.ts` use Firestore listeners/writes. Rich-text documents need conflict policy decision (Section 11). |
| `/todo`, `/todo/:pageId` | A\* | `hooks/useTodo.ts:2`, `components/Todo/TrelloDashboard.tsx:2`, `pages/TodoDashboard.tsx:9` — `onSnapshot` + `updateDoc`. |
| `/opportunities` | A\* | `hooks/useOpportunities.ts` (FS + one-shot read at `:137`), `components/CsvImporter.tsx:3` already uses `writeBatch`. |
| `/task-tracker`, `/task-tracker/:id` | A\* | `pages/TaskTrackerDashboard.tsx:2,113,132,150`, `pages/TaskTrackerPages.tsx:3,43,60,67,90`. |
| `/tracking-equipments` (ActiveControl / assets) | A\* | `hooks/useAssets.ts` (FS + awaited writes at `:185-278`); some UI files already modified in the dirty working tree. |
| `/amostras` (SampleControl) | A + C | Firestore `samples` collection at `pages/SampleControl.tsx:4` is A; `hooks/useSampleControl.ts:3-6,51,68,87,109,122` posts to placeholder Power Automate URLs (`SUA_URL_DO_...`) and is C — currently non-functional even online. Needs source-of-truth decision before Phase 1. |
| `/chips` (ChipControl) | B + C | `hooks/useSimcardOperations.ts:28,39` reads `chipAssignments` / `chipAssignmentHistory` — rules deny writes (B). Inventory comes from Datatem API via `hooks/useSimcardInventory.ts:57` — C. `manualSimcards` is read-only by rules (B). |
| `/comparacao` | A\* | Local PDF/XLSX generation (`hooks/useComparison.ts`); pdfjs worker currently from CDN at `useComparison.ts:8` — must be bundled locally in Phase 2 before offline export works. |
| `/AMIWinLossReport`, `/reports` | A\* | `hooks/useAMIReport.ts:387,449`, `utils/reportExporter.ts:215` — Firestore snapshots + client PDF; export must move to `runtime.saveFile()`. |
| `/admin` (AdminUsersPage) | A\* | `hooks/useAdminUsers.ts` (FS + awaited writes at `:49,72,88,101`). Note: rules currently allow any signed-in user to write `users`; authorization is UI-only and out of Phase 0 scope. |
| `/settings` | A\* | `settings`/`users` writes via `SettingsModal.tsx:43`, `pages/ProfilePage.tsx:9`; SharePoint/D Drive integration cards inside are C. |
| `/changelog`, `/construction` | A | Static/local content; no external dependency found. |
| `/testbooks`, `/testbook/:id`, `/testbook/pantheon-ng`, `/testbook/streetlight`, `/testbook/zeus`, `/testbook/HybridNIC`, `/se-sample-control` | A\* | `hooks/useTestbook.ts`, `useTestbookContent.ts` (FS), testbook editor rich text. Missing/mis-cased images listed in `docs/offline-audit.md` §7; offline export via `useTestbookPDF.ts:101` needs `runtime.saveFile()`. |
| `/documents` (Arquivos conectados), `/apresentacoes`, `/planilhas` | C | `services/sharepointDocumentsApi.ts`, `googleDriveApi.ts`, `fileStorageApi.ts`, `sharepointApi.ts` — all HTTP; `window.open` blob flows at `pages/PresentationsPage.tsx:189`, `SpreadsheetsPage.tsx:208`. Local generation of a sheet/PDF remains A after runtime export migration. |
| `/pesquisas` (ETLResearch) | C | `hooks/useETLResearch.ts:6,31,74,80` — Render API. |
| `/ambients` (ORCAS) | C | `pages/ORCAS.tsx:21-45` embeds raw HTTP IP iframes. |
| Chat / NexusChat / ChatFullscreen | A (demo) → C (real AI) | `contexts/AIContext.tsx` only toggles UI; `components/NexusChat.tsx:41` returns a hardcoded demo string. No LLM call exists today. If a real AI API is added it becomes C. |
| Notificações | A\* | `hooks/useNotifications.ts`, `components/NotificationListener.tsx`, `utils/notificationSystem.ts:16` — Firestore; needs non-blocking writes. |

## Coleções com escrita proibida pelas regras (classe B)

From `firestore.rules`: `chipAssignments`, `chipAssignmentHistory`, `manualSimcards`, `datatemInventory`, `datatemSyncState`, `datatemIntegration`, `sharepoint*`. Client writes will be rejected at sync time. Requirement: capture rejection, toast + "alterações com problema" entry, allow reapply/discard (Phase 1). No rules change is proposed.

## Serviços externos (classe C) — resumo

`DatatemService.ts:81`, `googleDriveApi.ts:81`, `sharepointApi.ts:95`, `sharepointDocumentsApi.ts:174,216,257`, `fileStorageApi.ts:141,182,202`, `hooks/useETLResearch.ts:31,74,80`, `hooks/useSampleControl.ts:51,68,87,109,122`, `components/Dashboard.tsx:21,29`, `pages/ORCAS.tsx:21-45`.

Firebase Storage: **not used** — no outbox needed for it today. Upload outbox decision (Section 11) applies only to Drive/SharePoint/fileStorage APIs.

## Pré-aquecimento do cache (candidatos — decisão pendente)

Suggested "essential" collections for the first online session after login (cost-aware; confirm with user):
1. `users/{uid}`, `companies/{companyId}`, `workspaces`, `departments`, `teams` — required to boot offline (`AuthRepository.ts:8,27,36,42,48`).
2. `opportunities`, `quickTasks`, `taskTrackers` — core daily work.
3. `pages`, `testbooks`, `workspaces` documents and `assets`/`chips`/`samples` — class A modules most likely used offline.
4. `settings`, `notifications`.

Confirm whether `InitialSyncDialog` with progress should be shown on first run, and whether `cacheSizeBytes` should be `CACHE_SIZE_UNLIMITED` or an explicit cap. Respect Firestore read costs; prefer piggybacking on existing listeners where possible.

## Critical caveats for Phase 1 UAT

- `AuthContext.tsx:43-79` blocks `loading = false` on four sequential one-shot reads; offline with cold cache must be made cache-first.
- `ConnectionIcons.tsx` cannot be used as a sync badge; new `components/sync/*` must be composed from existing shadcn/Untitled UI primitives.
- All export paths must go through `runtime.saveFile()` before class A export tests can pass on Tauri/Android.
- Do not clear IndexedDB as a workaround: pending writes live there.
