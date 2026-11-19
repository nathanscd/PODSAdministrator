# Phase 14 — UI Review

**Audited:** 2026-11-19
**Baseline:** `14-UI-SPEC.md` (approved design contract, `status: approved`)
**Screenshots:** not captured — code-only audit per orchestrator instruction (no manual browser UAT performed)

---

## Pillar Scores

| Pillar | Score | Key Finding |
|--------|-------|-------------|
| 1. Copywriting | 2/4 | Reconnect CTA uses contract-wrong label `Conectar conta Microsoft`; unconfigured state ships off-contract developer jargon |
| 2. Visuals | 3/4 | Structure and hierarchy are sound, but detail panel omits contracted `divide-y divide-border/50` and empty-state heading is visually flat |
| 3. Color | 3/4 | Zero hardcoded colors and correct 60/30/10 token usage; destructive color spills onto two generic action-error strings outside the reserved list |
| 4. Typography | 2/4 | Explicitly forbidden `font-medium` used twice; badge renders at 500 instead of contracted 600 — 3 weights where exactly 2 are allowed |
| 5. Spacing | 2/4 | Off-scale 12px/20px values, no `gap-6`, and the Switch lacks the mandated 44×44px touch target |
| 6. Experience Design | 2/4 | Exceptionally broad state coverage, but **BLOCKER**: Switch is permanently disabled with no handler, making activate/deactivate (CONN-01) impossible |

**Overall: 14/24**

---

## Top 3 Priority Fixes

1. **Switch is permanently `disabled` with no `onCheckedChange` — BLOCKER** — Users cannot activate or deactivate the SharePoint integration (CONN-01), the contracted `disabled` status branch is unreachable by any user action, and the spec's "disabled only until the response arrives" rule is violated. Users following the on-screen hint "Ative a integração…" have no operable control. — `IntegrationsSection.tsx:271-275`, `:322-329`, `14-UI-SPEC.md:41,61,83,163,196,227`. **Fix:** wire `onCheckedChange` to an enable/disable mutation (add the backend contract if none exists), change `disabled` to `disabled={loading}`, and hide the connect CTA in the `disabled` branch per the matrix.

2. **Reconnect CTA carries the wrong contracted label** — On the `problems` (expired/revoked token) recovery path the button reads `Conectar conta Microsoft` instead of `Reconectar conta Microsoft`; the spec reserves the reconnect label specifically for this state. — `IntegrationsSection.tsx:198,360`, `14-UI-SPEC.md:127,111`. **Fix:** parameterize `connectButton` so `status === "problems"` renders `Reconectar conta Microsoft` while keeping `Conectando conta Microsoft…` as the in-flight label.

3. **Typography contract broken by `font-medium` and a 500-weight badge** — The contract forbids `font-medium` outright and requires the badge at 600; the code uses `font-medium` on both inline error strings and inherits the Badge primitive's `font-medium` (500). — `IntegrationsSection.tsx:266,339,387`, `badge.tsx:8`, `14-UI-SPEC.md:96-98`. **Fix:** drop `font-medium` from lines 339/387 (inherit 400), add `font-semibold` to the Badge `className` at line 266, leaving exactly the two permitted weights.

---

## Detailed Findings

### Pillar 1: Copywriting (2/4)

Most contracted strings are reproduced verbatim — empty-state heading/body (`:333-337`), all load/disconnect error text (`:56-61`), destructive confirmation (`:218-221,225-233`), success toast (`:61`), switch label (`:274`), disabled hint (`:324-327`), timestamp copy (`:86,99`), and neutral status copy (`:52,311`). These are correct.

Deviations:

- **WARNING — wrong CTA label on `problems`:** the single shared `connectButton` (`:189-200`) renders `Conectar conta Microsoft` in the `problems` branch (`:360`). Contract requires `Reconectar conta Microsoft` (`14-UI-SPEC.md:127,167`). Note that `14-05-PLAN.md:146` itself specified the incorrect label, so the plan drifted from the approved contract; the contract governs this audit.
- **WARNING — off-contract, developer-facing copy:** the `unconfigured` branch (`:292-295`) tells the end user "Defina a URL da função de status do SharePoint para exibir o estado da conexão." This string appears nowhere in the Copywriting Contract (`14-UI-SPEC.md:122-153`) and exposes deployment internals to the user. Replace with a neutral user-facing message (or treat as a silent neutral status per D-13).
- **WARNING — invented alert title:** `Conexão com SharePoint expirada ou revogada` (`:347`) is not a contracted string. The contract supplies only the body copy (`14-UI-SPEC.md:132`). Either remove the title or use contracted wording.
- **INFO — duplicated failure feedback:** `START_ERROR` is rendered both inline (`:338-340`) and as a toast (`:163`); `DISCONNECT_ERROR` likewise inline (`:385-389`) and as a toast (`:179`). Redundant but not contract-breaking.

### Pillar 2: Visuals (3/4)

Passing elements: clear focal point in the header row (40×40 `rounded-xl bg-muted border-border` icon tile — `:249-254`; 18px/600 title — `:255-257`); all decorative icons are `aria-hidden` (`:66,70,74,251,332,346`); status is always text-bearing via `Badge` (`:266-269`), never color/icon-only (D-13 satisfied); the `Building2` fallback is explicitly permitted by `14-UI-SPEC.md:61`.

Deviations:

- **WARNING — detail panel dividers missing:** contract specifies `p-4`, `divide-y divide-border/50` for the detail panel (`14-UI-SPEC.md:62`). Implementation uses `p-4 space-y-2` (`:282`), producing whitespace-separated rows rather than ruled rows. Change to `divide-y divide-border/50` with direct children.
- **WARNING — flattened empty-state hierarchy:** `Nenhuma conta conectada` (`:333`) renders at `text-sm text-foreground` (14px/400), identical weight/size to body text. The typography table's Heading role is 18px/600 (`14-UI-SPEC.md:92`); the empty-state heading should use it to establish a focal point.
- **INFO — `syncing` affordance is text-only:** `:376-380` explains the disabled disconnect action in prose; acceptable, but the contracted spinner presence in the badge (`:70`) is the stronger visual signal.

### Pillar 3: Color (3/4)

Strong compliance: grep across both audited files returned **zero** hex/rgb literals (forbidden pattern #8 satisfied); all coloring uses CSS-variable utilities (`bg-muted`, `text-foreground`, `text-muted-foreground`, `text-destructive`, `border-border/50`). Accent (`Button variant="default"` → `--primary`, `:191`) is confined to the single reserved CTA element; the 60/30/10 distribution (background/card/muted dominant, primary only on the CTA) is preserved. Destructive is correctly applied to the disconnect button (`:209`), the confirmation action (`:229`), the `problems` badge variant (`:48`) and its alert (`:345-353`).

Deviation:

- **WARNING — destructive outside the reserved list:** `text-destructive` on the OAuth-start and disconnect action-failure strings (`:339`, `:387`) falls outside the two exclusive destructive uses declared at `14-UI-SPEC.md:113`. Use `text-foreground` with an explicit error prefix, or extend the contract deliberately.

Spacing-related token note: `border-border/50` and `bg-border/50` opacity modifiers are permitted by `14-UI-SPEC.md:116` — compliant.

### Pillar 4: Typography (2/4)

Size distribution: `text-lg` (18px, `:255`), `text-sm` (14px, multiple), `text-xs` (12px, multiple), plus `text-[11px]` on the badge (`:266`) — the latter is the explicitly permitted badge exception (`14-UI-SPEC.md:97`). Exactly the three declared sizes are in use; that part passes.

Weight distribution fails:

- **WARNING — forbidden `font-medium`:** `IntegrationsSection.tsx:339` and `:387` set `font-medium` (500). The contract states "Não usar `font-medium`, `font-bold` ou `font-black` no card" (`14-UI-SPEC.md:96`).
- **WARNING — badge weight is 500, not 600:** `Badge` at `IntegrationsSection.tsx:266` overrides only size (`text-[11px]`). The primitive's base class includes `font-medium` (`badge.tsx:8`), so the status badge renders at 500, while the contract requires 600 (`14-UI-SPEC.md:97`).
- Result: three weights (400, 500, 600) where the contract allows exactly two (400, 600).

### Pillar 5: Spacing (2/4)

Compliant usage: `gap-1` (xs/4px) inside the badge (`:266`), `gap-2` (sm/8px) between badge and switch (`:262`), `gap-4` (md/16px) between icon tile and title (`:248`) — matches the SettingsRow primitive (`SettingsModal.tsx:190-191`); `p-4` (16px) on the detail panel (`:282`); `min-h-11` (44px) on every CTA (`:193,209,302,316,393`). No literal px spacing values.

Deviations:

- **BLOCKER-adjacent / WARNING — Switch touch target:** the `Switch` (`:271-275`) sits in a bare `flex items-center gap-2` wrapper (`:262`) with no `min-h-11`/padding. The contract mandates 44×44px for the Switch (`14-UI-SPEC.md:83,234`), which the CTAs satisfy but the Switch does not.
- **WARNING — off-scale values:** `p-5` (20px) on `AlertDialogContent` (`:216`) and `mt-3` (12px) on `AlertDialogFooter` (`:224`), plus `space-y-3` (12px) at `:331,344,365`. None of 12px/20px appear in the declared scale (4/8/16/24/32/48/64 — `14-UI-SPEC.md:72-80`).
- **WARNING — contracted `gap-6` (lg/24px) never used:** spacing between blocks inside the detail panel is specified as `gap-6` (`14-UI-SPEC.md:77`) but implemented as `space-y-2`/`space-y-3` (`:282,331,344,365`); identity↔timestamp gap of `gap-2` (`:76`) is likewise not honored.

### Pillar 6: Experience Design (2/4)

Coverage is otherwise excellent — loading skeleton + accessible text (`:263-265,283-290`), status load failure with reload button (`:296-307`), neutral unknown-status branch (`:308-321`), disconnected empty state with `Cloud` icon (`:330-342`), populated identity/timestamp from backend only (`:366-375`), partial-data handling (`formatSync` fallback at `:86`; identity omitted when `accountEmail` is absent at `:354,366`), overflow handling via `truncate` + `title` (`:355,367`), disabled in-flight states (`:194,210,231,383`), destructive confirmation dialog (`:203-237`), `aria-live="polite"` on the status region (`:282`), `aria-busy` on the CTA (`:195`), and sonner toasts (`:163,176,179` — confirmed via `ToastContext.tsx:4`). Forbidden patterns 1–3 and 7 (no storage, no secrets, no URL parsing) are fully satisfied in `sharepointApi.ts:1-92,120-142`, and status is validated against the exact union with a neutral fallback (`:32-38,127-131`).

Blocking and notable defects:

- **BLOCKER — Switch cannot be operated:** `disabled` is hardcoded and no `onCheckedChange` exists (`:271-275`). This breaks CONN-01, contradicts "operável por teclado" (`14-UI-SPEC.md:227`) and "disabled until response only" (`:196`), and makes the `disabled` status branch unreachable. Compounding this, that branch renders a connect CTA (`:328`) even though the matrix requires the CTA hidden and no OAuth call (`14-UI-SPEC.md:163`) — a disabled integration currently offers a path that would initiate OAuth.
- **WARNING — missing CTA Spinner during OAuth start:** the loading CTA (`:189-200`) changes text, sets `aria-busy` and disables, but never renders the `Spinner` primitive required by `14-UI-SPEC.md:46,197`. `Loader2` is used only for the `syncing` badge (`:70`) and `AlertTriangle` for the problems alert (`:346`).
- **WARNING — AlertDialog initial focus not set:** the contract requires initial focus on `Manter conexão` and `Escape` to dismiss (`14-UI-SPEC.md:178,231`). No `initialFocus`/`autoFocus` is passed to `AlertDialog`/`AlertDialogCancel` (`:203-237`), so focus placement is left to primitive defaults and is not guaranteed.
- **WARNING — off-contract `enabled` field drives the Switch:** `:132` reads `data.enabled`, which is not in the contracted status response fields (`14-UI-SPEC.md:186` lists only `status`, `accountEmail?`, `lastSuccessfulSyncAt?`). If the backend omits it, a `connected` badge can render alongside an "off" switch — an internally inconsistent state. Drive switch state from the `status` enum as the matrix specifies.

**Registry audit:** 0 third-party blocks checked, no flags. `components.json` declares `"registries": {}` and the UI-SPEC Registry Safety table (`:266-273`) lists shadcn official only; the vetted-registry gate was not triggered.

---

## Files Audited

Baseline and context:
- `.planning/phases/14-oauth-e-ciclo-de-vida-da-conex-o/14-UI-SPEC.md` (approved contract)
- `.planning/phases/14-oauth-e-ciclo-de-vida-da-conex-o/14-CONTEXT.md`
- `.planning/phases/14-oauth-e-ciclo-de-vida-da-conex-o/14-01-PLAN.md`, `14-01-SUMMARY.md`, `14-05-PLAN.md`, `14-05-SUMMARY.md`, `14-RESEARCH.md`, `14-VALIDATION.md` (targeted search for intent/decisions)

Implementation under audit:
- `apps/web/src/components/IntegrationsSection.tsx`
- `apps/web/src/services/sharepointApi.ts`

Supporting primitives/config verified:
- `apps/web/src/components/ui/badge.tsx`
- `apps/web/src/components/ui/alert-dialog.tsx`
- `apps/web/src/components/SettingsModal.tsx` (SettingsRow / SettingsGroup / SettingsSection)
- `apps/web/src/contexts/ToastContext.tsx` (sonner)
- `apps/web/components.json` (registry safety)

---

## Fix Disposition

**Applied:** 2026-11-19

The BLOCKER and all contract warnings were remediated. The fix adds the previously
missing backend contract (`sharepoint_set_enabled`) so the switch can drive real state,
then aligns the component with `14-UI-SPEC.md`.

| Finding | Pillar | Status | Resolution |
|---------|--------|--------|------------|
| Switch permanently disabled / CONN-01 unreachable (BLOCKER) | 6 | Fixed | Added authenticated `sharepoint_set_enabled` endpoint (`main.py`, `oauth.py`) and `setIntegrationEnabled` client call (`sharepointApi.ts`); wired `onCheckedChange` with busy/failure feedback; `disabled` now only while loading/busy/unknown; the `disabled` status branch no longer renders a connect CTA. |
| Switch touch target below 44×44px | 5 | Fixed | Switch wrapped in a `min-h-11 min-w-11` flex container. |
| Wrong reconnect CTA label on `problems` | 1 | Fixed | `connectLabel` renders `Reconectar conta Microsoft` when `status === "problems"`; `Conectando conta Microsoft…` kept as the in-flight label. |
| Off-contract `unconfigured` developer copy | 1 | Fixed | `unconfigured` state and branch removed. |
| Invented alert title on `problems` | 1 | Fixed | `AlertTitle` removed; only the contracted `AlertDescription` body remains. |
| Detail panel dividers missing | 2 | Fixed | Detail panel now `p-4 divide-y divide-border/50`. |
| Flattened empty-state hierarchy | 2 | Fixed | `Nenhuma conta conectada` promoted to `text-lg font-semibold`. |
| Destructive color outside reserved list | 3 | Fixed | OAuth-start and disconnect action-error strings now `text-foreground`; destructive confined to the reserved disconnect button/action and `problems` badge/alert. |
| Forbidden `font-medium` (×2) | 4 | Fixed | Removed from both inline error strings (inherit 400). |
| Badge weight 500 instead of 600 | 4 | Fixed | `font-semibold` added to the status Badge `className`. |
| Off-scale `p-5` / `mt-3` / `space-y-3` | 5 | Fixed | Normalized to scale values (`p-4`, `mt-4`, `space-y-2`). |
| Contracted `gap-6` never used | 5 | Fixed | Empty-state block uses `gap-6`; detail rows use `space-y-2` within the divided panel. |
| Missing CTA Spinner during OAuth start | 6 | Fixed | `Loader2` spinner rendered inside the connect CTA while starting, with `aria-busy`. |
| AlertDialog initial focus not set | 6 | Fixed | `initialFocus={cancelRef}` on `AlertDialogContent`; `AlertDialogCancel` converted to `forwardRef` and receives the ref (default focus = `Manter conexão`; `Escape` dismisses via primitive). |
| Off-contract `enabled` field drives the Switch | 6 | Fixed | Switch state derived solely from the `status` enum (`disabled` ⇒ off); `data.enabled` no longer read. |
| Duplicated failure feedback (inline + toast) | 1 | Accepted (INFO) | Left unchanged — redundancy is not contract-breaking; inline text carries the reload affordance, the toast carries the transient signal. |
| `syncing` affordance is text-only | 2 | Accepted (INFO) | Left unchanged — permitted by the spec; badge spinner is the primary signal. |

**Verification performed in the main checkout** (worktrees disabled via `workflow.use_worktrees=false`):

- Backend: full pytest suite `236 passed, 1 skipped` (deps installed into a temp target dir).
- Frontend: `npm run web:build` succeeded; `tsc --noEmit` (with a `--ignoreDeprecations` override for the pre-existing tsconfig value) reports **zero** errors in the three modified files (21 pre-existing errors elsewhere are unrelated).

**Commits:** `fix(14): add authenticated sharepoint_set_enabled endpoint`, `fix(14): add setIntegrationEnabled client call`, `fix(14): make SharePoint integration switch operable`.
