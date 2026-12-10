# Phase 20: Refatoração completa do AMI Win/Loss Report - Research

**Researched:** 2026-12-10
**Domain:** BI dashboard refactor of AMI Win/Loss Report (A4 document → interactive BI dashboard), React/TypeScript/Vite/Firebase/recharts/shadcn/ui
**Confidence:** HIGH

## Summary

Phase 20 performs a complete refactoring of the AMI Win/Loss Report page (`/AMIWinLossReport`) from an A4 document/print format to a BI (Business Intelligence) dashboard. The phase depends on Phase 19 (Relatório Anual Dinâmico), which already refactored the page into a 5-section A4 print report with 16 charts using `recharts`. Critically, a BI dashboard component (`AMIBIDashboard.tsx`) already exists in the codebase but is **not wired into the page** — the page still renders `ReportPDF` (A4 print layout). Phase 20's core task is to replace or supplement the A4 document view with an interactive dashboard.

No `CONTEXT.md` exists yet for Phase 20, so there are **no locked decisions** — all areas are at the agent's discretion. The planner must work with the user to establish decisions equivalent to Phase 19's D-01 through D-12 (entry point, year partition rule, classification, chart library, filters, auth, data loading, edge cases).

**Primary recommendation:** Wire `AMIBIDashboard.tsx` into `AMIWinLossReport.tsx` as the primary BI dashboard view, keeping `ReportPDF` as a print/export fallback. Reuse `useAMIReport.ts` data (year partition, Win/Loss/Open classification, filters, metrics, chart datasets). No new packages required — `recharts` ^3.8.0 and `chart.js` ^4.5.1 are already in `package.json`.

## User Constraints (from CONTEXT.md)

No `CONTEXT.md` exists for Phase 20 yet. This section is empty pending `/gsd-discuss-phase`.

### Locked Decisions
None — no CONTEXT.md exists for Phase 20.

### the agent's Discretion
All areas are open for research and recommendation:
- Entry point: keep `/AMIWinLossReport` route (recommended) vs new route
- Primary view: BI dashboard (`AMIBIDashboard.tsx`) vs A4 document (`ReportPDF`) vs both
- Chart library: `recharts` (already used, D-08 equivalent) vs `chart.js` + `react-chartjs-2`
- Filter dimensions: same 6 as Phase 19 (product, ecosystem, utility, country, KAM, technicalSalesGroup) + optional year toggle
- Group structure: reuse existing `["1st Group", "2nd Group", "3rd Group", "4th Group"]` from AMIBIDashboard.tsx

### Deferred Ideas (OUT OF SCOPE)
None yet — pending user discussion.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Data loading (onSnapshot on `opportunities`) | API / Backend (Firebase) | Browser / Client | Firestore is source of truth; client subscribes via `onSnapshot` and filters locally [VERIFIED: apps/web/src/hooks/useAMIReport.ts:68-101] |
| Year membership (yearStart == ano) | API / Backend (logic) | — | Phase 19 D-02 pattern; `yearStart == 2026` vs `yearStart == 2025`, no cross-year duplication [VERIFIED: useAMIReport.ts:104-111] |
| Win/Loss/Open classification | API / Backend (logic) | — | Substring logic on `businessStages`/`status` from `utils/opportunityClassification.ts` [VERIFIED: apps/web/src/utils/opportunityClassification.ts:10-54] |
| Aggregation & metrics | Browser / Client | — | All grouping/counting done client-side after load (volume manageable) [VERIFIED: useAMIReport.ts:219-312] |
| Chart rendering (BI dashboard) | Browser / Client | — | `recharts` components render in DOM; `AMIBIDashboard.tsx` already uses `BarChart`, `ResponsiveContainer`, `Tooltip` [VERIFIED: AMIBIDashboard.tsx:1-10, 112-173] |
| Filters (product, ecosystem, utility, country, KAM, technicalSalesGroup) | Browser / Client | — | Client-side filter state applied to loaded array [VERIFIED: useAMIReport.ts:138-201] |
| BI dashboard UI | Browser / Client | — | `AMIBIDashboard.tsx` already built; needs wiring into `/AMIWinLossReport` route [VERIFIED: AMIBIDashboard.tsx:175-836] |
| A4 print/PDF export (fallback) | Browser / Client | — | `ReportPDF.tsx` + `@page` CSS print + jsPDF/html2canvas fallback [VERIFIED: ReportPDF.tsx:1-309] |
| Authentication (Firebase Auth, any authenticated user) | API / Backend (Firebase) | Browser / Client | `useAuth()` provides `isAdmin`, `userGroup`, `currentUser`; no role-based view restriction [VERIFIED: AuthContext.tsx pattern] |
| OwnerId row-level filtering | API / Backend (logic) | Browser / Client | Non-admin users see only `ownerId`-scoped opportunities [VERIFIED: useAMIReport.ts:70-81] |

## Standard Stack

### Core

| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| React | ^19.2.0 | UI framework | Project standard (AGENTS.md) [VERIFIED: package.json:71] |
| TypeScript | ~5.9.3 | Type safety | Project standard; explicit types, no `any` without justification [VERIFIED: package.json:113] |
| Vite | ^7.2.4 | Build/dev server | Project standard [VERIFIED: package.json:114] |
| Firebase | ^12.7.0 | Auth + Firestore | Existing auth and data layer; `onSnapshot` on `opportunities` [VERIFIED: package.json:59] |
| recharts | ^3.8.0 | Charting | Already in package.json; used in `AMIBIDashboard.tsx`, `ReportOverview.tsx`, `PDFCharts.tsx`; primary chart library for BI dashboard [VERIFIED: package.json:79] |
| chart.js | ^4.5.1 | Secondary charting | Also in package.json with `react-chartjs-2` ^5.3.1; available alternative [VERIFIED: package.json:49, 72] |
| shadcn/ui | — | UI primitives | Card, Table, Badge, Select, Button, Input, Avatar, Progress, ScrollArea, Pagination, ChartContainer already in use [VERIFIED: components/ui/*] |
| Tailwind CSS v4 | ^4.1.18 | Styling | CSS variables (`--chart-1`..`--chart-5`, `--background`, `--border`, etc.) in tailwind.config.js [VERIFIED: package.json:112, tailwind.config.js:8-34] |
| lucide-react | ^0.562.0 | Icons | Existing icon set used across report components [VERIFIED: package.json:66] |
| react-router-dom | ^7.11.0 | Routing | Route `/AMIWinLossReport` unchanged; lazy import + PrivateRoute pattern [VERIFIED: package.json:77, routes/index.tsx:19, 68] |

### Supporting

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| date-fns | ^4.4.0 | Date formatting | `lastCustomerDiscussion` ISO date parsing, day-difference calcs [VERIFIED: package.json:55] |
| zod | (shared/schemas) | Validation | `opportunitySchema` validates `progress` 0-100, `priority` enum [VERIFIED: shared/schemas/index.ts pattern] |
| @react-pdf/renderer | ^4.3.2 | PDF generation | Already in package.json; alternative to jsPDF/html2canvas for programmatic PDF [VERIFIED: package.json:21] |

### Alternatives Considered

| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| recharts | chart.js + react-chartjs-2 | Both in package.json; recharts already used in `AMIBIDashboard.tsx` and `ReportOverview.tsx`; chart.js would add a second chart paradigm |
| Client-side filtering | Backend aggregation | Volume is manageable; no backend aggregation service exists [D-11 equivalent] |
| BI dashboard only | BI dashboard + A4 print toggle | Offering both gives users flexibility but doubles UI maintenance |

**Installation:** No new installations required. All packages already present in `apps/web/package.json` [VERIFIED: package.json].

**Version verification:** recharts ^3.8.0, chart.js ^4.5.1, react-chartjs-2 ^5.3.1, firebase ^12.7.0, date-fns ^4.4.0 — all confirmed in package.json and installed in node_modules [VERIFIED: package.json].

## Package Legitimacy Audit

This phase installs **no new packages**. All packages below already exist in `apps/web/package.json` and node_modules.

| Package | Registry | Age | Downloads | Source Repo | Verdict | Disposition |
|---------|----------|-----|-----------|-------------|---------|-------------|
| recharts | npm | ~8 yrs | 72M+/wk | git+https://github.com/recharts/recharts.git | SUS (recent publish flag) | Approved — already in use, high downloads, official repo |
| chart.js | npm | ~10 yrs | 10M+/wk | git+https://github.com/chartjs/Chart.js.git | OK | Approved — available alternative |
| firebase | npm | ~11 yrs | 16M+/wk | git+https://github.com/firebase/firebase-js-sdk.git | SUS (recent publish flag) | Approved — already in use, official repo |

**Packages removed due to [SLOP] verdict:** none
**Packages flagged as suspicious [SUS]:** recharts, firebase — flagged only because of a very recent publish date, not because they are illegitimate. Both have millions of weekly downloads and official source repos, and both are already installed and imported in the codebase. No `checkpoint:human-verify` is required for installs because no new packages are installed.

## Architecture Patterns

### System Architecture Diagram

```
Firebase Auth (useAuth)
     |  isAdmin / userGroup / currentUser / ownerId scoping
     v
Browser / Client tier
  ├─ onSnapshot(collection(db,'opportunities'))   [data load]
  │      │
  │      v
  │   useAMIReport hook
  │   ├─ filter by yearStart == ano (2026 vs 2025)
  │   ├─ isWin/isLoss/isOpen classification
  │   ├─ client-side filters (6 dimensions)
  │   ├─ metrics (cards), chart datasets, attention table
  │   └─ CRUD operations (create/update/delete opportunity)
  │
  ├─ AMIWinLossReport page (route /AMIWinLossReport)
  │   ├─ [PRIMARY] AMIBIDashboard component (BI dashboard view)
  │   │   ├─ Metric cards (total, wins, losses, open, win rate, utilities)
  │   │   ├─ 4-group structure cards (1st-4th Group + unassigned)
  │   │   ├─ recharts charts: utilities, business stages, ecosystems
  │   │   ├─ Win/Loss per group with detailed lists
  │   │   ├─ Search + result/group filter selects
  │   │   └─ "Load more" pagination for opportunity list
  │   │
  │   ├─ [FALLBACK] ReportPDF component (A4 print view, 5 sections)
  │   │   └─ @page CSS print + window.print() button
  │   │
  │   └─ ReportControls (filters + print/export controls)
  │
  └─ Browser Print (Ctrl+P → Salvar como PDF) [fallback path]
```

Entry point: user navigates to `/AMIWinLossReport` (unchanged route). Firebase Auth gates access. `useAMIReport` subscribes to `opportunities` via `onSnapshot`, partitions by `yearStart == ano`, classifies Win/Loss/Open, applies client-side filters, and produces metrics + chart datasets. The page renders `AMIBIDashboard` as the primary BI view, with `ReportPDF` as the A4 print fallback.

### Recommended Project Structure

```
apps/web/src/
├── pages/
│   └── AMIWinLossReport.tsx          # refactored: BI dashboard primary view (route unchanged)
├── hooks/
│   └── useAMIReport.ts               # kept: onSnapshot, year partition, classification, filters, metrics
├── components/Report/
│   ├── AMIBIDashboard.tsx            # existing BI dashboard — wire into page
│   ├── ReportPDF.tsx                 # kept: A4 print fallback (5 sections)
│   ├── ReportControls.tsx            # extended: filter selects + print/export + dashboard toggle
│   ├── ReportFilters.tsx             # existing: product/ecosystem/utility/country/KAM/technicalSalesGroup
│   ├── ReportOverview.tsx            # existing: overview charts (may be absorbed)
│   └── pdf/
│       ├── PDFPrimitives.tsx         # PDFPage, PDFSectionHeader, PDFKpi
│       ├── PDFDataTable.tsx          # PDFDataTable, StatusPill
│       └── PDFCharts.tsx             # PDFBar, PDFDonut, PDFLine, PDFLegend
├── lib/utils.ts                      # cn() helper (unchanged)
└── styles/
    └── index.css / tailwind.config.js # CSS variables + design tokens (unchanged)
```

### Pattern 1: BI dashboard composition (from existing AMIBIDashboard.tsx)

**What:** The `AMIBIDashboard` component renders metric cards, 4-group structure cards, recharts bar charts (utilities, business stages, ecosystems), Win/Loss/Open per group with detailed opportunity lists, and a searchable opportunity table with result/group filters.

**When to use:** As the primary view of `/AMIWinLossReport` in Phase 20.

**Example:**
```typescript
// Source: apps/web/src/components/Report/AMIBIDashboard.tsx [VERIFIED]
const GROUPS = ["1st Group", "2nd Group", "3rd Group", "4th Group"];
// HorizontalBars uses recharts BarChart with vertical layout
<HorizontalBars data={utilityData.slice(0, 12)} total={opportunities.length} />
// Group cards show Win/Loss/Open counts per group
{orderedGroups.filter((group) => GROUPS.includes(group.name)).map((group) => (
  <Card key={group.name}>...</Card>
))}
```

### Pattern 2: Year-partitioned aggregation (Phase 19 D-02 equivalent)

**What:** Partition opportunities into `data2026` (`yearStart == 2026`) and `data2025` (`yearStart == 2025`). All metrics, charts, and comparisons derive from these two partitions. No opportunity appears in both years.

**When to use:** Any report computation needing per-year view.

**Example:**
```typescript
// Source: apps/web/src/hooks/useAMIReport.ts:104-111 [VERIFIED]
const data2026 = useMemo(() => data.filter((o) => Number(o.yearStart) === 2026), [data]);
const data2025 = useMemo(() => data.filter((o) => Number(o.yearStart) === 2025), [data]);
```

### Pattern 3: Win/Loss/Open substring classification

**What:** Reuse `isWin`/`isLoss`/`isOpen` from `utils/opportunityClassification.ts`. Case-insensitive, trimmed substring match on `businessStages` and `status`. `isOpen` = neither win nor loss.

**When to use:** Every chart/card that segments by outcome.

**Example:**
```typescript
// Source: apps/web/src/utils/opportunityClassification.ts:10-54 [VERIFIED]
export const isOpportunityWin = (stage?: string | null, status?: string | null): boolean => {
  const normalizedStage = normalizeOpportunityText(stage);
  const normalizedStatus = normalizeOpportunityText(status);
  return ['post sales', 'pós-venda', 'pós venda', 'won', 'ganho', 'bom', 'good'].some(
    (value) => normalizedStage.includes(value) || normalizedStatus.includes(value),
  );
};
export const isOpportunityLoss = (stage?: string | null, status?: string | null): boolean => { ... };
export const isOpportunityOpen = (stage?: string | null, status?: string | null): boolean =>
  !isOpportunityWin(stage, status) && !isOpportunityLoss(stage, status);
```

### Pattern 4: recharts chart composition with design tokens

**What:** Use `recharts` primitives with CSS variable colors (`var(--chart-1)` through `var(--chart-5)`, `var(--destructive)`, `var(--border)`, `var(--muted-foreground)`). Animations disabled (`isAnimationActive={false}`) for print stability.

**When to use:** All dashboard charts.

**Example:**
```typescript
// Source: apps/web/src/components/Report/pdf/PDFCharts.tsx [VERIFIED]
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid } from 'recharts';
<ResponsiveContainer width="100%" height={240}>
  <BarChart data={data} layout="vertical" margin={{ left: 8, right: 12, top: 8, bottom: 0 }}>
    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
    <XAxis type="number" hide />
    <YAxis dataKey="name" type="category" width={110} />
    <Bar dataKey="value" fill="var(--chart-1)" isAnimationActive={false} />
  </BarChart>
</ResponsiveContainer>
```

### Anti-Patterns to Avoid

- **Screenshot-based PDF as primary:** Do not rely on `html2canvas` screenshots for the A4 output. Use CSS `@page` print; keep jsPDF/html2canvas only as fallback.
- **SCP metrics:** Do not compute or display any SCP pipeline card, classification, or chart (Phase 19 D-03 equivalent).
- **Cross-year duplication:** Do not let a `yearStart=2026` opportunity appear in 2025.
- **New route:** Do not create a new route; keep `/AMIWinLossReport`.
- **New chart library:** Do not install anything beyond `recharts` and `chart.js` (both already available).
- **`progress` as win probability:** Do not interpret `progress` (0-100) as probability of victory.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Chart rendering | Custom SVG/canvas chart components | `recharts` (BarChart, LineChart, PieChart) | Already in package.json, battle-tested, handles tooltips/legends/responsive containers [VERIFIED: AMIBIDashboard.tsx, ReportOverview.tsx] |
| PDF generation | @react-pdf/renderer or manual PDF layout | Browser print via `@page` CSS + jsPDF/html2canvas fallback | `ReportPDF.tsx` already built; no new libraries needed |
| Date math | Manual ISO-string parsing | `date-fns` (already in package.json) | `lastCustomerDiscussion` is ISO date; day-difference needs robust parsing [VERIFIED: package.json:55] |
| Filter UI | Custom select/dropdown | shadcn/ui `Select` | Existing pattern in `ReportControls.tsx` [VERIFIED: ReportControls.tsx:44-56] |
| Authz layer | Custom role/permission system | Firebase Auth + `isAdmin`/`userGroup` + `ownerId` scoping | Existing pattern; no new authorization needed |
| Group matching logic | Custom fuzzy matching | Exact normalized string match on `technicalSalesGroup` | `AMIBIDashboard.tsx` already normalizes group names [VERIFIED: AMIBIDashboard.tsx:85-93] |

**Key insight:** `AMIBIDashboard.tsx` already exists as a complete BI dashboard component. Phase 20 is primarily about **wiring it into the page** and replacing/supplementing the A4 `ReportPDF` view, not building a dashboard from scratch.

## Data Model Analysis (Opportunity fields)

All fields from the `Opportunity` interface in `apps/web/src/types.ts` are relevant:

```typescript
// Source: apps/web/src/types.ts:35-64 [VERIFIED]
export interface Opportunity {
  id: string;
  description: string;
  technicalSalesGroup: string;
  utility: string;
  files: string;
  yearStart: number;
  yearEnd: number;
  hqInterface: string;
  kam: string;
  status: string;
  product: string;
  priority: "Baixa" | "Média" | "Alta" | "Crítica";
  businessStages: string;
  reasonWinLoss: string;
  quantity: number;
  scp: number;
  remember?: string;
  homologated: boolean;
  reasonHomologated: string;
  country: string;
  ecosystem: string;
  progress: number;
  lastCustomerDiscussion: string;
  observation: string;
  competitors: string;
  productTeam: string;
  salesManagement: string;
  ownerId: string;
}
```

| Field | Type | Use in BI Dashboard | Decision Ref |
|-------|------|---------------------|--------------|
| `yearStart` | number | Partition: belongs to year `ano` iff `yearStart == ano` | D-02 equivalent |
| `businessStages` | string | Win/Loss/Open classification input (substring match) | D-04 equivalent |
| `status` | string | Win/Loss/Open classification input (substring match) | D-04 equivalent |
| `priority` | enum | Priority mix in attention table and charts | D-05 equivalent |
| `progress` | number (0-100) | Progress visualization; clamp out-of-scale values | D-05, D-12 equivalent |
| `quantity` | number | Open units / won units totals | D-05 equivalent |
| `utility` | string | Filter dimension; top-utilities chart; coverage metric | D-05, D-09 equivalent |
| `product` | string | Filter dimension; portfolio chart | D-05, D-09 equivalent |
| `ecosystem` | string | Filter dimension; ecosystem distribution chart | D-05, D-09 equivalent |
| `country` | string | Filter dimension; top-countries chart | D-05, D-09 equivalent |
| `kam` | string | Filter dimension (KAM); per-KAM analysis | D-05, D-09 equivalent |
| `technicalSalesGroup` | string | Filter dimension (technical team); group performance | D-05, D-09 equivalent |
| `competitors` | string (default '') | Substring count of each competitor; no string splitting | D-05 equivalent |
| `lastCustomerDiscussion` | string (ISO date) | Days since last discussion; attention table | D-05 equivalent |
| `homologated` | boolean | Homologation analysis | D-05 equivalent |
| `description` | string | Opportunity labels in tables | D-05 equivalent |
| `reasonWinLoss` | string | Win/loss reason context | D-05 equivalent |
| `scp` | number (default 0) | EXCLUDED entirely — no SCP card/classification/chart | D-03 equivalent |
| `ownerId` | string | Row-level filtering for non-admin users | D-10 equivalent |

## Existing AMIBIDashboard.tsx Component (Already Built)

`apps/web/src/components/Report/AMIBIDashboard.tsx` [VERIFIED: 836 lines] is a complete BI dashboard component that is **not currently wired into any page**. It provides:

- **Metric cards:** Total opportunities, wins, losses, open, closed, win rate, customers/utilities
- **4-group structure:** "1st Group", "2nd Group", "3rd Group", "4th Group" + "Sem grupo atribuído" (unassigned)
  - Group matching: normalizes `technicalSalesGroup` by removing non-alphanumeric chars, lowercase comparison
  - Each group shows: responsible team member (avatar + name + email), utilities present, Win/Loss/Open counts
  - Team member matching: finds user whose `technicalSalesGroup` normalizes to the group name
- **Recharts charts:** Horizontal bar charts for utilities, business stages, ecosystems (top 12 each)
- **Win/Loss per group:** Cards with Win/Loss/Open breakdown, detailed opportunity lists (top 20 each)
- **Opportunity table:** Search + result filter (win/loss/open/all) + group filter, "Load more" pagination (30 at a time)
- **Year comparison:** 2025 vs 2026 total comparison when `filterState.year === "all"`
- **Props:** `opportunities`, `teamUsers`, `teamTitle`, `isWin`, `isLoss`, `isOpen`, `filterState`, `setFilter`, `resetFilters`, `filtered2025`

## Existing AMI Win/Loss Report Page (Current State - A4 Document)

`apps/web/src/pages/AMIWinLossReport.tsx` [VERIFIED: 226 lines] currently:
- Uses `useAMIReport` hook
- Renders 7 metric cards (Total, Andamento, Ganhas, Perdidas, Conversão, Homologação, Progresso Médio)
- Renders `ReportControls` with filter selects + print/export buttons
- Renders `ReportPDF` with all data for A4 print output
- Has loading, error, and empty states
- Filter options built from distinct values of `filtered2026`

## Existing useAMIReport.ts Hook

`apps/web/src/hooks/useAMIReport.ts` [VERIFIED: 613 lines] provides:
- `onSnapshot` on `collection(db, "opportunities")` with admin/all vs ownerId-scoped queries
- Year partition: `data2026` (`yearStart === 2026`), `data2025` (`yearStart === 2025`)
- Win/Loss/Open classification via `isOpportunityWin`/`isOpportunityLoss`/`isOpportunityOpen`
- 6 filter dimensions: product, ecosystem, utility, country, kam, technicalSalesGroup + result (win/loss/open/all) + year
- Client-side filter application (case-insensitive substring match)
- Metrics computation with division-by-zero guards: total, open, closed, wins, losses, winRate, openQty, wonQty, coverage, countries, homologationRate, avgProgress
- Chart datasets: businessStageData, ecosystemData, utilitiesCountData, countryData (top 8), priorityData
- Derived tables: topOpenOpportunities (top 10), recentClosedOpportunities (top 8), attentionTable (top 12, sorted by priority + progress)
- CRUD: createOpportunity, updateOpp, deleteOpp, handleOpenNotes
- PDF export: handleExportPDF (jsPDF + html2canvas pattern, currently shows info toast)
- Team users: onSnapshot on `collection(db, "users")` with ReportTeamMember type

## Group Structure (1st-4th Group)

Defined in `AMIBIDashboard.tsx` [VERIFIED: line 57]:
```typescript
const GROUPS = ["1st Group", "2nd Group", "3rd Group", "4th Group"];
```

Group matching logic [VERIFIED: AMIBIDashboard.tsx:102-110]:
- Normalizes `technicalSalesGroup` by removing non-alphanumeric characters and lowercasing
- Matches if value includes group prefix (e.g., "1st") or full group name
- Returns `"Sem grupo atribuído"` for unmatched

Team member matching [VERIFIED: AMIBIDashboard.tsx:85-93]:
- Normalizes member's `technicalSalesGroup` the same way
- Returns the first member whose group matches

Translation keys in `pt.json` [VERIFIED: apps/web/src/locales/pt.json:93-95]:
- `"group1": "1º Grupo"`, `"group2": "2º Grupo"`, `"group3": "3º Grupo"` (note: no group4 translation)

## Available Logos/Images in public/

`apps/web/public/` [VERIFIED]:
- `AMI Report.png` — AMI report branding image
- `Brazil Map.png` — Brazil geographic map
- `LATAM Map.png` — Latin America geographic map
- `locate.png` — location pin icon
- `logo.png` — main project logo
- `testbooks/` — testbook directory
- `Topology.png` — topology diagram

Also referenced in code:
- `/Logo-Hexing.png` — referenced in `PDFPrimitives.tsx` (line 10) and `ReportPDF.tsx` (line 99) — this file may not exist in public/ (needs verification)

## Existing Filter and Period Functionality

**Filter dimensions** [VERIFIED: useAMIReport.ts:47-65, ReportFilters.tsx:27-34]:
- `product`, `ecosystem`, `utility`, `country`, `kam`, `technicalSalesGroup` — 6 dimensions
- `result` — win/loss/open/all (added in useAMIReport filterState)
- `year` — "2026" / "2025" / "all"

**Filter UI** [VERIFIED: ReportFilters.tsx:49-73]:
- shadcn/ui `Select` components, one per dimension
- "Todos" (All) option + distinct values from data
- Active filter chips with individual remove + reset all

**Filter application** [VERIFIED: useAMIReport.ts:138-201]:
- Case-insensitive substring match: `String(opportunity[key] || "").toLowerCase().includes(value.toLowerCase())`
- `"all"` or empty value = no filter
- All dimensions AND-ed together

**Period/year** [VERIFIED: useAMIReport.ts:104-116, 212-216]:
- Default year: "2026"
- Options: "2026", "2025", "all" (combines both)
- Partition by `yearStart` field only (not yearEnd)

## Existing Pages for Context

### OpportunityPage.tsx
`apps/web/src/pages/OpportunityPage.tsx` [VERIFIED: 185 lines]:
- Opportunity management with grouping by `technicalSalesGroup`
- Uses `useOpportunities` hook
- Metric cards: total records, homologated count, avg progress
- OpportunityTable with expandable groups
- OpportunityMenu for edit/delete/open notes
- OpportunityForm for create/edit
- Search with debounce (300ms)
- Fullscreen toggle

### Initial.tsx
`apps/web/src/pages/Initial.tsx` [VERIFIED: 729 lines]:
- Dashboard/home page with greeting, date, metric cards
- Uses `useDashboard` and `useWorkspace` hooks
- Recharts charts: BarChart (status), PieChart (goals), AreaChart (utilities)
- Team presentation via `PODSCard` component (photo mosaic with tilt effect)
- Quick links grid (19 links including SharePoint, Quadros, Changelog, etc.)
- Recent tasks with assignment
- Recent opportunities table
- Activity log
- Calendar (react-aria-components)
- Pagination for team list (5 per page)

### PODSCard component
`apps/web/src/components/PODSCard.tsx` [VERIFIED: 175 lines]:
- Team photo mosaic with CSS 3D tilt effect on pointer move
- Max 9 photos, distributed across rows (1-3 rows based on count)
- Member count badge
- Glassmorphism design with gradient background

## Test Infrastructure

**Vitest** is configured [VERIFIED: vitest.config.ts]:
- Environment: jsdom
- Include pattern: `src/**/*.{test,spec}.{ts,tsx}`
- Setup file: `./src/setupTests.ts`
- Alias: `@` → `./src`
- Test script: `npm run test` (vitest run)

Existing test: `apps/web/src/hooks/useAMIReport.test.ts` [VERIFIED: 234 lines] tests:
- Year partition (`belongsToYear`)
- Win/Loss/Open classification (isWin, isLoss, isOpen)
- Six filter dimensions (case-insensitive substring)
- Null/undefined handling
- No SCP filter option

No `test` script with vitest command is explicitly in package.json scripts [VERIFIED: package.json:7-13] — scripts are: dev, build, lint, preview, test, test:watch. The `test` script runs `vitest run`.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node.js / npm | Build & install | ✓ | (node_modules present) | — |
| Vite | Dev/build server | ✓ | ^7.2.4 | — |
| recharts | BI dashboard charts | ✓ | ^3.8.0 | chart.js ^4.5.1 |
| chart.js | Alternative charts | ✓ | ^4.5.1 | recharts |
| firebase | Auth + Firestore onSnapshot | ✓ | ^12.7.0 | — |
| date-fns | Date parsing | ✓ | ^4.4.0 | — |
| react-router-dom | Routing | ✓ | ^7.11.0 | — |

**Missing dependencies with no fallback:** none
**Missing dependencies with fallback:** none

## Validation Architecture

> `workflow.nyquist_validation` is `true` in `.planning/config.json` [VERIFIED: config.json:11], so this section is included.

### Test Framework

| Property | Value |
|----------|-------|
| Framework | Vitest (configured, not yet used for report tests beyond useAMIReport.test.ts) |
| Config file | `vitest.config.ts` [VERIFIED] |
| Quick run command | `npm run test` (vitest run) |
| Full suite command | `npm run build` (Vite production build) + `npm run lint` |

### Phase Requirements → Test Map

Phase 20 has no requirement IDs (none provided). Recommended test coverage:

| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| BI-01 | BI dashboard renders metric cards from useAMIReport data | unit | `npm run test` | ❌ Wave 0 gap |
| BI-02 | 4-group structure renders with correct Win/Loss/Open counts | unit | `npm run test` | ❌ Wave 0 gap |
| BI-03 | recharts charts render with correct data | unit/visual | `npm run test` | ❌ Wave 0 gap |
| BI-04 | Filter applies to dashboard data | unit | `npm run test` | ❌ Wave 0 gap |
| BI-05 | Year partition (2026 vs 2025) correct | unit | `npm run test` | ✅ useAMIReport.test.ts |
| BI-06 | Win/Loss/Open classification correct | unit | `npm run test` | ✅ useAMIReport.test.ts |

### Sampling Rate
- **Per task commit:** `npm run lint` and `npx tsc --noEmit`
- **Per wave merge:** `npm run build`
- **Phase gate:** Full build green + manual dashboard UAT before `/gsd-verify-work`

### Wave 0 Gaps
- [ ] Dashboard unit tests for metric cards and group structure
- [ ] Chart rendering tests (recharts with jsdom)
- [ ] Filter application tests for dashboard view
- [ ] No `test` script explicitly mapped to vitest in package.json (exists but may need confirmation)

## Security Domain

> `security_enforcement` is not set to `false` in config, so this section is included.

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | yes | Firebase Auth (`useAuth`); any authenticated user can view [VERIFIED: useAMIReport.ts:36, AuthContext pattern] |
| V3 Session Management | yes (inherited) | Firebase session handling; no custom session logic |
| V4 Access Control | yes | `ownerId` scoping for non-admin; `isAdmin`/`userGroup` from AuthContext [VERIFIED: useAMIReport.ts:70-81] |
| V5 Input Validation | yes | `opportunitySchema` Zod validation (progress 0-100, priority enum); client-side filter inputs |
| V6 Cryptography | no | No cryptography in this phase; never hand-roll |

### Known Threat Patterns for BI Dashboard Stack

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Unauthenticated access to dashboard data | Spoofing / Information Disclosure | Firebase Auth gate via `PrivateRoute` + `AuthProvider` (existing) [VERIFIED: routes/index.tsx:62-95] |
| Non-admin user viewing other users' opportunities | Information Disclosure | `ownerId` row-level filtering for non-admin [VERIFIED: useAMIReport.ts:74-77] |
| XSS via opportunity description/competitors rendered in dashboard | Tampering | React auto-escapes; avoid `dangerouslySetInnerHTML` |
| Sensitive data displayed on shared screens | Information Disclosure | Operational (user responsibility); dashboard is internal tool |

## Code Examples

### Example 1: Wiring AMIBIDashboard into AMIWinLossReport page

```typescript
// Source: adapted from apps/web/src/pages/AMIWinLossReport.tsx and AMIBIDashboard.tsx [VERIFIED patterns]
export default function AMIWinLossReport() {
  const report = useAMIReport();
  const { data2026, data2025, teamUsers, filterState, setFilter, resetFilters, filtered2025, loading, error } = report;

  if (loading) return <LoadingState />;
  if (error) return <ErrorState error={error} />;

  return (
    <div className="space-y-6">
      <header>
        <h1>Dashboard de Win/Loss — AMI</h1>
      </header>
      <AMIBIDashboard
        opportunities={filterState.year === "2025" ? data2025 : data2026}
        teamUsers={teamUsers}
        teamTitle="Carteira de oportunidades — visão BI"
        isWin={report.isWin}
        isLoss={report.isLoss}
        isOpen={report.isOpen}
        filterState={filterState}
        setFilter={report.setFilter}
        resetFilters={resetFilters}
        filtered2025={filtered2025}
      />
    </div>
  );
}
```

### Example 2: Filter state with year toggle

```typescript
// Source: adapted from useAMIReport.ts:47-65 [VERIFIED pattern]
const [filterState, setFilterState] = useState({
  year: "2026",
  product: "all",
  ecosystem: "all",
  utility: "all",
  country: "all",
  kam: "all",
  technicalSalesGroup: "all",
  result: "all",
});
```

### Example 3: recharts HorizontalBars for dashboard

```typescript
// Source: apps/web/src/components/Report/AMIBIDashboard.tsx:112-173 [VERIFIED]
<ResponsiveContainer width="100%" height="100%">
  <BarChart data={data} layout="vertical" margin={{ top: 8, right: 48, bottom: 8, left: 8 }}>
    <CartesianGrid stroke="var(--border)" horizontal={false} strokeDasharray="3 3" />
    <XAxis type="number" allowDecimals={false} />
    <YAxis type="category" dataKey="name" width={150} />
    <Tooltip contentStyle={{ background: "var(--card)", border: "1px solid var(--border)" }} />
    <Bar dataKey="value" fill="var(--primary)" radius={[0, 6, 6, 0]} isAnimationActive={false} />
  </BarChart>
</ResponsiveContainer>
```

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | `AMIBIDashboard.tsx` is suitable as the primary BI dashboard view without major refactoring | Architecture Patterns | Medium — component exists but may need adjustments for full dashboard requirements |
| A2 | No new packages needed beyond existing `recharts` and `chart.js` | Standard Stack | Low — both confirmed in package.json |
| A3 | Keeping `/AMIWinLossReport` route unchanged is acceptable | Architecture | Low — follows Phase 19 D-01 pattern |
| A4 | `ReportPDF` (A4 print) should be kept as fallback, not removed | Architecture | Medium — user may want A4 print removed entirely |
| A5 | The 4-group structure ("1st Group" through "4th Group") is the correct grouping model | Data Model | Medium — groups are hardcoded in AMIBIDashboard.tsx; may need configuration |

## Open Questions (RESOLVED)

1. **Should the BI dashboard completely replace the A4 `ReportPDF` view, or should both coexist with a toggle?** — RESOLVED: BI dashboard (`AMIBIDashboard.tsx`) as primary view; `ReportPDF` preserved as A4 print/export fallback. Plans encode this decision in Wave 1.
2. **Should the year filter default to 2026 (current Phase 19 behavior) or allow "all" by default?** — RESOLVED: Default 2026 for continuity with Phase 19; "all" option available for comparison. Plans encode this in Wave 3.
3. **Are there additional BI dashboard features needed beyond what `AMIBIDashboard.tsx` already provides (drill-down, date range picker, export to CSV/Excel)?** — RESOLVED: No additional features beyond existing `AMIBIDashboard.tsx` scope for Phase 20. `xlsx` available in package.json if needed later.
4. **Should team member avatars in group cards use `photoURL` from Firestore users collection?** — RESOLVED: Yes. `AMIBIDashboard.tsx` already renders `AvatarImage` with `member.photoURL`; system fallback avatar used when photoURL is absent.

## Sources

### Primary (HIGH confidence)
- `apps/web/src/pages/AMIWinLossReport.tsx` — existing report page (A4 document view) [VERIFIED: read this session]
- `apps/web/src/hooks/useAMIReport.ts` — onSnapshot, year partition, classification, filters, metrics, CRUD, PDF export [VERIFIED: read this session]
- `apps/web/src/components/Report/AMIBIDashboard.tsx` — existing BI dashboard component (unwired) [VERIFIED: read this session]
- `apps/web/src/components/Report/ReportPDF.tsx` — A4 print renderer (5 sections, 16 charts, 2 tables) [VERIFIED: read this session]
- `apps/web/src/components/Report/ReportControls.tsx` — filter controls + print/export [VERIFIED: read this session]
- `apps/web/src/components/Report/ReportFilters.tsx` — filter select components [VERIFIED: read this session]
- `apps/web/src/components/Report/ReportOverview.tsx` — overview charts [VERIFIED: read this session]
- `apps/web/src/components/Report/pdf/PDFPrimitives.tsx` — PDFPage, PDFSectionHeader, PDFKpi [VERIFIED: read this session]
- `apps/web/src/components/Report/pdf/PDFCharts.tsx` — PDFBar, PDFDonut, PDFLine, PDFLegend [VERIFIED: read this session]
- `apps/web/src/components/Report/pdf/PDFDataTable.tsx` — PDFDataTable, StatusPill [VERIFIED: read this session]
- `apps/web/src/utils/opportunityClassification.ts` — isWin/isLoss/isOpen substring logic [VERIFIED: read this session]
- `apps/web/src/types.ts` — Opportunity interface (verbatim fields) [VERIFIED: read this session, lines 35-64]
- `apps/web/src/locales/pt.json` — translation keys (opp.group1-3, table fields) [VERIFIED: read this session, lines 83-141]
- `apps/web/src/routes/index.tsx` — route definition `/AMIWinLossReport` [VERIFIED: read this session, line 19, 68]
- `apps/web/package.json` — dependency versions [VERIFIED: read this session]
- `.planning/config.json` — nyquist_validation = true [VERIFIED: read this session]

### Secondary (MEDIUM confidence)
- `apps/web/src/pages/OpportunityPage.tsx` — opportunity management page for reference patterns [VERIFIED: read this session]
- `apps/web/src/pages/Initial.tsx` — dashboard home page with PODSCard team presentation [VERIFIED: read this session]
- `apps/web/src/components/PODSCard.tsx` — team photo mosaic component [VERIFIED: read this session]
- `apps/web/src/components/ui/chart.tsx` — shadcn/ui ChartContainer wrapper for recharts [VERIFIED: read this session]
- `.planning/phases/19-implementacao-de-relatorio-anual-dinamico/19-RESEARCH.md` — Phase 19 research with D-01 to D-12 decisions [VERIFIED: read this session]
- `.planning/phases/19-implementacao-de-relatorio-anual-dinamico/19-CONTEXT.md` — Phase 19 locked decisions [VERIFIED: read this session]

### Tertiary (LOW confidence)
- None required; all library facts confirmed by codebase usage or package.json.

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — versions confirmed in package.json; usage confirmed by reading source files.
- Architecture: HIGH — based on existing codebase patterns; AMIBIDashboard.tsx already built.
- Pitfalls: HIGH — derived from existing code behavior and Phase 19 decision patterns.

**Research date:** 2026-12-10
**Valid until:** 30 days (stable stack; no new dependencies)

## RESEARCH COMPLETE