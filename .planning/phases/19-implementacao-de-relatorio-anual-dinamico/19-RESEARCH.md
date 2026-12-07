# Phase 19: Implementação de Relatório Anual Dinâmico - Research

**Researched:** 2026-12-07
**Domain:** Annual executive report (opportunities), A4 portrait print-to-PDF, React/TypeScript/Vite/Firebase/recharts
**Confidence:** HIGH

## Summary

Phase 19 refactors the existing `/AMIWinLossReport` route (no new route, per D-01) into a Relatório Anual Dinâmico focused on 2026 performance with a 2025 comparison at the end, rendered in A4 portrait for browser print-to-PDF. The phase reuses the existing stack: `recharts` ^3.8.0 for charts, `jsPDF` + `html2canvas` as the existing PDF export pattern, Firebase `onSnapshot` on `collection(db, 'opportunities')` for real-time loading, and the existing `isWin`/`isLoss`/`isOpen` substring classification. All 12 decisions (D-01 to D-12) in CONTEXT.md are locked and must be honored; there is no agent discretion area.

**Primary recommendation:** Refactor `apps/web/src/pages/AMIWinLossReport.tsx`, `apps/web/src/hooks/useAMIReport.ts`, and `apps/web/src/components/Report/*` in place to render 5 sections / 16 charts / 2 tables (attention + 2025×2026 comparison) using `recharts`, filtered by product/ecosystem/utility/country/KAM/technicalSalesGroup, with `@page { size: A4 portrait; margin: 12mm; }` CSS for browser print-to-PDF. No new packages may be installed (D-08).

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
- D-01: Entry point — refatorar rota existente. Usar a rota existente `/AMIWinLossReport` em vez de criar nova rota. Refatorar `apps/web/src/pages/AMIWinLossReport.tsx`, `apps/web/src/hooks/useAMIReport.ts` e `apps/web/src/components/Report/*` para entregar o Relatório Anual Dinâmico. Reversibilidade: costly — altera rota publicada e navegação existente (Header, AppSidebar, Reports.tsx). Justificativa: O usuário instruiu explicitamente a inspeção e refatoração de tudo que pertence à rota `/AMIWinLossReport`.
- D-02: Regra de pertencimento ao ano — yearStart == ano. Uma oportunidade pertence ao ano `ano` se `yearStart == ano` (Opção B). Sem duplicação entre anos. Uma oportunidade com yearStart=2026 aparece apenas em 2026, mesmo que yearEnd=2027. Reversibilidade: costly — afeta todos os cálculos de métricas, gráficos e a tabela comparativa 2025 x 2026. Justificativa: Decisão do usuário na discussão de Phase 19. A criação de novas oportunidades já define `yearStart = anoAtual` e `yearEnd = anoAtual + 1` (useOpportunities.ts:69-70).
- D-03: SCP excluído. O campo `scp` (number, default 0) é excluído completamente do relatório. Nenhum card de pipeline comercial por SCP, nenhuma classificação por SCP, nenhum gráfico de SCP. Reversibilidade: reversible — pode ser adicionado posteriormente se o significado for confirmado. Justificativa: Decisão do usuário — SCP não entra no relatório sob nenhuma forma de classificação entre oportunidades.
- D-04: Classificação Win/Loss/Open. Reutilizar a lógica existente de `useAMIReport.ts` (isWin/isLoss/isOpen) baseada em substring match de `businessStages` e `status`: isWin: contém 'post sales', 'pós-venda', 'pós venda', 'won', 'ganho', 'bom', 'good'; isLoss: contém 'archived', 'arquivo', 'lost', 'perdido', 'cancel', 'ruim', 'bad'; isOpen: não é win nem loss. Reversibilidade: costly — altera a semântica de fechamento comercial usada por todos os indicadores. Justificativa: Padrão já estabelecido no sistema (useAMIReport.ts:102-114), consistente com o relatório existente.
- D-05: Campos usados e seus significados. Todos os campos do modelo `Opportunity` (shared/types/crm/index.ts) são mapeados: description, utility, product, kam, businessStages, priority, progress, lastCustomerDiscussion, country, ecosystem, competitors, status, homologated, remember, reasonWinLoss, quantity, yearStart, yearEnd. competitors é string (default ''). Não dividir ou normalizar strings arbitrariamente — contar oportunidades onde cada concorrente aparece como substring. lastCustomerDiscussion é string ISO date. Usar para cálculo de dias desde última discussão. progress é number 0-100 (Zod valida). Não interpretar como probabilidade de vitória.
- D-06: Estrutura do relatório (5 seções, A4 retrato). Seguir a estrutura do requisito: Seção 1: Indicadores principais de 2026 (cards); Seção 2: Análise do pipeline (gráficos 1-3); Seção 3: Análise do portfólio (gráficos 4-8); Seção 4: Análise técnica e homologações + acompanhamento (gráficos 9-12, tabela de atenção); Seção 5: Comparativo 2025 x 2026 (tabela comparativa + gráficos 13-16). Reversibilidade: costly — define a estrutura visual do documento. Justificativa: Especificação detalhada no objetivo do Phase 19.
- D-07: Formato A4 e impressão. Layout A4 retrato (210mm x 297mm) com `@page { size: A4 portrait; margin: 12mm; }`. Impressão via navegador (Ctrl+P → Salvar como PDF). Não depender de screenshots. Reversibilidade: reversible — ajuste de CSS. Justificaba: Requisito explícito do Phase 19 (seção 10).
- D-08: Biblioteca de gráficos. Usar `recharts` (já em dependências do package.json) para todos os gráficos. Não instalar nova biblioteca de gráficos. Reversibilidade: reversible — mas adicionaria dependência. Justificativa: `recharts` ^3.8.0 já está em `apps/web/package.json`. `chart.js` também está disponível.
- D-09: Filtros funcionais. Filtros por produto, ecossistema, utility, país (country), KAM (kam) e equipe técnica (technicalSalesGroup). Os filtros refletem em indicadores, gráficos e tabelas. Ao imprimir, filtros ativos devem ser exibidos no documento. Reversibilidade: reversible — pode ser implementado em fases. Justificativa: Requisito do Phase 19 (seção 12).
- D-10: Autenticação e autorização. Usar autenticação Firebase existente (AuthContext). Qualquer usuário autenticado pode visualizar o relatório. Não há restrição por role para visualização. Dados são filtrados por `ownerId` apenas se o usuário não for admin (seguir padrão existente de `isAdmin`/`userGroup` em useOpportunities.ts). Reversibilidade: costly — altera modelo de segurança. Justificativa: Arquitetura existente de auth. Não criar nova camada de autorização.
- D-11: Carregamento de dados. Carregar oportunidades via `onSnapshot` em `collection(db, 'opportunities')` (padrão existente de useOpportunities.ts e useAMIReport.ts). Não carregar toda a coleção indiscriminadamente — aplicar filtros no cliente após o carregamento, pois o volume de oportunidades é gerenciável. Reversibilidade: reversible — pode mover para agregação backend se o volume crescer. Justificativa: Padrão existente no codebase. Não há serviço de agregação backend para oportunidades.
- D-12: Tratamento de edge cases. Tratamento para: loading (skeleton), falha na consulta, ausência de oportunidades, campos nulos/vazios, divisão por zero (taxas mostram N/A quando denominador zero), períodos sem dados, valores fora da escala (progress > 100 ou < 0), oportunidades sem lastCustomerDiscussion. Reversibilidade: reversible — ajuste de lógica. Justificativa: Requisito do Phase 19 (seção 12 e 13).

### the agent's Discretion
Nenhuma área ficou sem decisão. Todas as áreas cinza identificadas foram resolvidas nas decisões D-01 a D-12. Em modo auto, seguir as decisões capturadas neste documento.

### Deferred Ideas (OUT OF SCOPE)
- SCP como métrica financeira — requer confirmação de significado, unidade e moeda (decisão D-03 exclui por now)
- Agregação backend para grandes volumes de oportunidades — se o volume crescer além do carregamento cliente viável
- Filtro por equipe técnica além de technicalSalesGroup — se houver modelo de equipe separado
- Histórico mensal de criação/fechamento — requer createdAt/closedAt confiáveis (não confirmados no modelo)
- Comparativo por mês (janeiro-dezembro) — requer datas de criação/fechamento, não apenas yearStart/yearEnd
- Mapa geográfico interativo — requer nova dependência (não introduzir somente para esta visualização)
- Snapshot/mês para comparação temporal — usa coleção `monthly_reports` existente (useAMIReport.ts)
- Exportação via Cloud Function (apis/reporting-functions) — atualmente é stub, não usar
</user_constraints>

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Data loading (onSnapshot on `opportunities`) | API / Backend (Firebase) | Browser / Client | Firestore is the source of truth; client subscribes via `onSnapshot` and filters locally (D-11) [VERIFIED: apps/web/src/hooks/useAMIReport.ts:55-86, useOpportunities.ts:34-50] |
| Year membership (yearStart == ano) | API / Backend (logic) | — | Determines which opportunities belong to 2026 vs 2025; no cross-year duplication (D-02) [VERIFIED: 19-CONTEXT.md D-02] |
| Win/Loss/Open classification | API / Backend (logic) | — | Substring logic on `businessStages`/`status`; reused from existing hook (D-04) [VERIFIED: useAMIReport.ts:102-114] |
| Aggregation & metrics | Browser / Client | — | All grouping/counting done client-side after load (volume manageable) (D-11) |
| Chart rendering (16 charts, recharts) | Browser / Client | — | recharts components render in the DOM for both screen and print [VERIFIED: ReportOverview.tsx, PDFCharts.tsx] |
| Filters (product, ecosystem, utility, country, KAM, technicalSalesGroup) | Browser / Client | — | Client-side filter state applied to the loaded array; active filters shown in print (D-09) |
| A4 print layout & PDF export | Browser / Client | — | `@page { size: A4 portrait; margin: 12mm; }` + browser Ctrl+P → PDF (D-07); jsPDF/html2canvas retained as fallback (D-07: não depender de screenshots) |
| Authentication (Firebase Auth, any authenticated user) | API / Backend (Firebase) | Browser / Client | `useAuth()` provides `isAdmin`, `userGroup`, `currentUser`; no role-based view restriction (D-10) [VERIFIED: AuthContext.tsx:102-103] |
| OwnerId row-level filtering | API / Backend (logic) | Browser / Client | Non-admin users see only `ownerId`-scoped opportunities; admin sees all (D-10) |

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| React | ^19.2.0 | UI framework | Project standard (AGENTS.md) [VERIFIED: package.json:69] |
| TypeScript | ~5.9.3 | Type safety | Project standard; explicit types, no `any` without justification [VERIFIED: package.json:108] |
| Vite | ^7.2.4 | Build/dev server | Project standard [VERIFIED: package.json:109] |
| Firebase | ^12.7.0 | Auth + Firestore | Existing auth and data layer; `onSnapshot` on `opportunities` [VERIFIED: package.json:57] |
| recharts | ^3.8.0 | Charting | Already in package.json; used in ReportOverview.tsx & PDFCharts.tsx; no new chart library (D-08) [VERIFIED: package.json:77] |
| jsPDF | ^4.2.0 | PDF generation | Existing export pattern (useAMIReport.ts:401-458); fallback to CSS print [VERIFIED: package.json:62] |
| html2canvas | ^1.4.1 | DOM→canvas | Existing export pattern; D-07 prefers CSS print over screenshots [VERIFIED: package.json:60] |
| shadcn/ui | — | UI primitives | Card, Table, Badge, Select, Button, Skeleton already in use [VERIFIED: components/ui/*] |
| Tailwind CSS v4 | ^4.1.18 | Styling | CSS variables (--chart-1..5, --background, etc.) in index.css [VERIFIED: package.json:107, index.css:65-91] |
| lucide-react | ^0.562.0 | Icons | Existing icon set used across report components [VERIFIED: package.json:64] |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| date-fns | ^4.4.0 | Date formatting | `lastCustomerDiscussion` ISO date parsing, day-difference calcs [VERIFIED: package.json:53] |
| zod | (shared/schemas) | Validation | `opportunitySchema` already validates `progress` 0-100, `priority` enum [VERIFIED: shared/schemas/index.ts:82-110] |
| react-router-dom | ^7.11.0 | Routing | Route `/AMIWinLossReport` unchanged; lazy import + PrivateRoute pattern [VERIFIED: package.json:75, routes/index.tsx:19,68] |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| recharts | chart.js + react-chartjs-2 | Both in package.json, but D-08 locks recharts; chart.js would add a second chart paradigm |
| jsPDF + html2canvas (screenshot) | @react-pdf/renderer | @react-pdf already in package.json but D-07 mandates CSS print / browser PDF, not programmatic PDF generation |
| Client-side filtering | Backend aggregation | Volume is manageable; no backend aggregation service exists (D-11) |

**Installation:** No new installations. All packages already present in `apps/web/package.json` [VERIFIED: package.json].

**Version verification:** recharts ^3.8.0, jspdf ^4.2.0, html2canvas ^1.4.1, firebase ^12.7.0 — all confirmed in package.json and installed in node_modules [VERIFIED: package.json].

## Package Legitimacy Audit

This phase installs **no new packages** (D-08: "Não instalar nova biblioteca de gráficos"). All packages below already exist in `apps/web/package.json` and node_modules. Legitimacy was checked via `gsd-tools query package-legitimacy check` [VERIFIED: gsd-tools package-legitimacy check].

| Package | Registry | Age | Downloads | Source Repo | Verdict | Disposition |
|---------|----------|-----|-----------|-------------|---------|-------------|
| recharts | npm | ~8 yrs | 72,663,222/wk | git+https://github.com/recharts/recharts.git | SUS (too-new publish 2026-11-29) | Approved — already in use, high downloads, official repo |
| jspdf | npm | ~12 yrs | 22,774,554/wk | git+https://github.com/parallax/jsPDF.git | OK | Approved |
| html2canvas | npm | ~4 yrs | 27,553,238/wk | git+ssh://git@github.com/niklasvh/html2canvas.git | OK | Approved |
| firebase | npm | ~11 yrs | 16,941,382/wk | git+https://github.com/firebase/firebase-js-sdk.git | SUS (too-new publish 2026-11-16) | Approved — already in use, high downloads, official repo |

**Packages removed due to [SLOP] verdict:** none
**Packages flagged as suspicious [SUS]:** recharts, firebase — flagged only because of a very recent publish date ("too-new"), not because they are illegitimate. Both have tens of millions of weekly downloads and official source repos, and both are already installed and imported in the codebase. No `checkpoint:human-verify` is required for installs because no new packages are installed. If the planner adds any new package later, it must pass the legitimacy gate first.

*Note:* Per the package legitimacy protocol, packages discovered via WebSearch or training data that have not been verified against an authoritative source are tagged `[ASSUMED]`. All packages here are verified via `package.json` (the project's own manifest) plus the legitimacy seam, so none are `[ASSUMED]`.

## Architecture Patterns

### System Architecture Diagram

```
Firebase Auth (useAuth)
     |  isAdmin / userGroup / currentUser
     v
Browser / Client tier
  ├─ onSnapshot(collection(db,'opportunities'))  [D-11]
  │      │
  │      v
  │   useAMIReport hook
  │   ├─ filter by yearStart == ano  [D-02]
  │   ├─ isWin/isLoss/isOpen         [D-04]
  │   ├─ client-side filters         [D-09]
  │   ├─ 16 chart datasets + 2 tables
  │   └─ metrics (cards)
  │
  ├─ AMIWinLossReport page (route /AMIWinLossReport)  [D-01]
  │   ├─ metric cards (Seção 1)
  │   ├─ ReportControls (filters + print)  [D-09]
  │   ├─ ReportPDF (5 sections, 16 charts, 2 tables)  [D-06]
  │   └─ CSS print: @page { size: A4 portrait; margin: 12mm; }  [D-07]
  │
  └─ Browser Print (Ctrl+P → Salvar como PDF)  [D-07]
```

Entry point: user navigates to `/AMIWinLossReport` (unchanged route). Firebase Auth gates access (any authenticated user). `useAMIReport` subscribes to `opportunities` via `onSnapshot`, partitions by `yearStart == ano` (2026 vs 2025), classifies Win/Loss/Open, applies client-side filters, and produces 16 chart datasets + 2 tables + metric cards. `ReportPDF` renders 5 A4 portrait sections. Printing via browser Ctrl+P → "Salvar como PDF" uses the `@page` CSS rule. jsPDF/html2canvas remains as a programmatic fallback but is not the primary path (D-07: não depender de screenshots).

### Recommended Project Structure
```
apps/web/src/
├── pages/
│   └── AMIWinLossReport.tsx          # refactored: annual report page (route unchanged)
├── hooks/
│   └── useAMIReport.ts               # refactored: onSnapshot, year partition, classification, filters, metrics
├── components/Report/
│   ├── ReportPDF.tsx                 # refactored: 5 A4 sections, 16 charts, 2 tables
│   ├── ReportControls.tsx            # extended: filter selects + print controls
│   ├── ReportFilters.tsx             # NEW: product/ecosystem/utility/country/KAM/technicalSalesGroup
│   ├── ReportOverview.tsx            # kept/absorbed: existing overview charts
│   └── pdf/
│       ├── PDFPrimitives.tsx         # PDFPage, PDFSectionHeader, PDFKpi
│       ├── PDFDataTable.tsx          # PDFDataTable, StatusPill
│       └── PDFCharts.tsx             # PDFBar, PDFDonut, PDFLine, PDFLegend (recharts)
├── lib/utils.ts                      # cn() helper (unchanged)
└── styles/
    └── index.css                     # CSS variables + @media print block (may add @page rule)
```

### Pattern 1: Year-partitioned aggregation (D-02)
**What:** Partition opportunities into `data2026` (`yearStart == 2026`) and `data2025` (`yearStart == 2025`). All metrics, charts, and the comparison table derive from these two partitions. No opportunity appears in both years.
**When to use:** Any report computation that needs a per-year view.
**Example:**
```typescript
// Source: apps/web/src/hooks/useAMIReport.ts (existing pattern, to be adapted)
// Verbatim decision rule: yearStart == ano (19-CONTEXT.md D-02)
const data2026 = useMemo(() => currentData.filter((o) => Number(o.yearStart) === 2026), [currentData]);
const data2025 = useMemo(() => currentData.filter((o) => Number(o.yearStart) === 2025), [currentData]);
```

### Pattern 2: Win/Loss/Open substring classification (D-04)
**What:** Reuse `isWin`/`isLoss`/`isOpen` from the existing hook. Case-insensitive, trimmed substring match on `businessStages` and `status`. `isOpen` = neither win nor loss.
**When to use:** Every chart/card that segments by outcome.
**Example:**
```typescript
// Source: apps/web/src/hooks/useAMIReport.ts:102-114 [VERIFIED]
const normalizeString = (str?: string) => String(str || '').trim().toLowerCase();
const isWin = (stage?: string, status?: string) => {
  const s = normalizeString(stage);
  const st = normalizeString(status);
  return ['post sales', 'pós-venda', 'pós venda', 'won', 'ganho', 'bom', 'good'].some(v => s.includes(v) || st.includes(v));
};
const isLoss = (stage?: string, status?: string) => {
  const s = normalizeString(stage);
  const st = normalizeString(status);
  return ['archived', 'arquivo', 'lost', 'perdido', 'cancel', 'ruim', 'bad'].some(v => s.includes(v) || st.includes(v));
};
const isOpen = (stage?: string, status?: string) => !isWin(stage, status) && !isLoss(stage, status);
```

### Pattern 3: recharts chart composition (D-08)
**What:** Use `recharts` primitives already proven in the codebase: `BarChart`, `LineChart`, `PieChart`, `Bar`, `Line`, `Pie`, `Cell`, `XAxis`, `YAxis`, `CartesianGrid`, `ChartTooltip`, `ChartContainer`, `ResponsiveContainer`. Animations disabled (`isAnimationActive={false}`) for print stability (as in PDFCharts.tsx).
**When to use:** All 16 charts.
**Example:**
```typescript
// Source: apps/web/src/components/Report/pdf/PDFCharts.tsx [VERIFIED]
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, PieChart, Pie, Cell, LineChart, Line } from 'recharts';
const grid = <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />;
<ResponsiveContainer width="100%" height={height}>
  <BarChart data={data} layout="vertical" margin={{ left: 8, right: 12, top: 8, bottom: 0 }}>
    {grid}
    <XAxis type="number" hide />
    <YAxis dataKey="name" type="category" width={110} tickLine={false} axisLine={false} />
    <Bar dataKey="value" fill={color} radius={[0, 6, 6, 0]} isAnimationActive={false} />
  </BarChart>
</ResponsiveContainer>
```

### Anti-Patterns to Avoid
- **Screenshot-based PDF as primary:** Do not rely on `html2canvas` screenshots for the A4 output (D-07: "Não depender de screenshots"). Use CSS `@page` print; keep jsPDF/html2canvas only as a fallback.
- **SCP metrics:** Do not compute or display any SCP pipeline card, classification, or chart (D-03).
- **Cross-year duplication:** Do not let a `yearStart=2026` opportunity appear in 2025 (D-02).
- **New route:** Do not create a new route; keep `/AMIWinLossReport` (D-01).
- **New chart library:** Do not install anything other than `recharts` (D-08).
- **`progress` as win probability:** Do not interpret `progress` (0-100) as probability of victory (D-05).

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Chart rendering | Custom SVG/canvas chart components | `recharts` (BarChart, LineChart, PieChart) | Already in package.json, battle-tested, handles tooltips/legends/responsive containers [VERIFIED: ReportOverview.tsx, PDFCharts.tsx] |
| PDF generation | @react-pdf/renderer or manual PDF layout | Browser print via `@page` CSS + jsPDF/html2canvas fallback | D-07 mandates browser print-to-PDF; @react-pdf already in package.json but not the chosen path |
| Date math | Manual ISO-string parsing | `date-fns` (already in package.json) | `lastCustomerDiscussion` is ISO date; day-difference needs robust parsing [VERIFIED: package.json:53] |
| Filter UI | Custom select/dropdown | shadcn/ui `Select` | Existing pattern in ReportControls.tsx [VERIFIED: ReportControls.tsx:44-56] |
| Authz layer | Custom role/permission system | Firebase Auth + `isAdmin`/`userGroup` + `ownerId` scoping | Existing pattern (D-10); no new authorization [VERIFIED: AuthContext.tsx:102-103] |

**Key insight:** Every deceptively complex problem in this phase (charts, PDF, filters, auth, date parsing) already has an established solution in the project's dependency set. The phase is a refactor/recombination of existing assets, not greenfield invention.

## Data Model Analysis (Opportunity fields)

All fields from `shared/types/crm/index.ts` are mapped (D-05). Verbatim interface [VERIFIED: shared/types/crm/index.ts:3-31]:

```typescript
export interface Opportunity extends BaseEntity {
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
  priority: 'Baixa' | 'Média' | 'Alta';
  businessStages: string;
  reasonWinLoss: string;
  quantity: number;
  scp: number;
  remember: string;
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

`BaseEntity` adds `id`, `createdAt`, `updatedAt`, `createdBy`, `updatedBy`, `isDeleted`, `deletedAt` [VERIFIED: shared/schemas/index.ts:15-23].

| Field | Type | Use in Report | Decision Ref |
|-------|------|---------------|--------------|
| `yearStart` | number | Partition: belongs to year `ano` iff `yearStart == ano`; drives 2026 vs 2025 split | D-02 |
| `yearEnd` | number | Context only; not used for year membership | D-02 |
| `businessStages` | string | Win/Loss/Open classification input (substring match) | D-04 |
| `status` | string | Win/Loss/Open classification input (substring match) | D-04 |
| `priority` | 'Baixa' \| 'Média' \| 'Alta' | Pipeline attention ranking; priority mix chart | D-05 |
| `progress` | number (0-100) | Progress charts; clamp out-of-scale values (>100/<0) | D-05, D-12 |
| `quantity` | number | Open units / won units totals | D-05 |
| `utility` | string | Filter dimension; top-utilities chart; coverage metric | D-05, D-09 |
| `product` | string | Filter dimension; portfolio chart | D-05, D-09 |
| `ecosystem` | string | Filter dimension; ecosystem distribution chart | D-05, D-09 |
| `country` | string | Filter dimension; top-countries chart | D-05, D-09 |
| `kam` | string | Filter dimension (KAM); per-KAM analysis | D-05, D-09 |
| `technicalSalesGroup` | string | Filter dimension (technical team); group performance | D-05, D-09 |
| `competitors` | string (default '') | Substring count of each competitor appearing; no string splitting/normalization | D-05 |
| `lastCustomerDiscussion` | string (ISO date) | Days since last discussion; attention table | D-05 |
| `homologated` | boolean | Homologation analysis (technical + homologations) | D-05 |
| `description` | string | Opportunity labels in tables | D-05 |
| `reasonWinLoss` | string | Win/loss reason context | D-05 |
| `scp` | number (default 0) | EXCLUDED entirely — no SCP card, classification, or chart | D-03 |
| `ownerId` | string | Row-level filtering for non-admin users | D-10 |

Zod validation [VERIFIED: shared/schemas/index.ts:82-110]: `progress: z.number().min(0).max(100).default(0)`, `priority: z.enum(['Baixa', 'Média', 'Alta']).default('Média')`, `yearStart: z.number().int()`, `yearEnd: z.number().int()`, `competitors: z.string().default('')`, `country: z.string().default('Brasil')`.

## Chart Inventory (16 charts → recharts components)

Per D-06: 5 sections, 16 charts, 2 tables (attention + comparison). All charts use `recharts` (D-08); animations disabled for print stability.

| # | Section | Chart | recharts Component | Data Source | Purpose |
|---|---------|-------|-------------------|-------------|---------|
| 1 | 2 – Pipeline | Evolução 2026 (Win/Loss/Open over time) | `LineChart` + `Line` ×3 | snapshots or monthly partition | Pipeline trend over 2026 |
| 2 | 2 – Pipeline | Win/Loss split 2026 | `PieChart` (donut) | `isWin`/`isLoss` counts | Closed-outcome mix |
| 3 | 2 – Pipeline | Pipeline por etapa (businessStages) | `BarChart` (vertical) | `businessStages` aggregation | Stage concentration |
| 4 | 3 – Portfólio | Distribuição por ecossistema | `PieChart` | `ecosystem` aggregation | Portfolio mix |
| 5 | 3 – Portfólio | Top utilities | `BarChart` | `utility` top-N | Utility volume |
| 6 | 3 – Portfólio | Prioridade do pipeline | `BarChart` | `priority` counts (Baixa/Média/Alta) | Attention focus |
| 7 | 3 – Portfólio | Top países | `BarChart` | `country` top-N | Geographic spread |
| 8 | 3 – Portfólio | Portfólio por produto | `BarChart`/`PieChart` | `product` counts | Product concentration |
| 9 | 4 – Técnica | Homologadas vs não homologadas | `PieChart` | `homologated` boolean | Homologation rate |
| 10 | 4 – Técnica | Progresso médio por utilidade | `BarChart` | `progress` avg per utility | Technical progress |
| 11 | 4 – Acompanhamento | Dias desde última discussão | `BarChart` | `lastCustomerDiscussion` date diff | Stale-opportunity flag |
| 12 | 4 – Acompanhamento | Competidores (substring count) | `BarChart` | `competitors` substring count | Competitive landscape (D-05) |
| 13 | 5 – Comparativo | Total oportunidades 2025 vs 2026 | `BarChart` (grouped) | `yearStart` partition counts | Volume comparison |
| 14 | 5 – Comparativo | Win/Loss 2025 vs 2026 | `BarChart` (grouped, ×3) | `isWin`/`isLoss`/`isOpen` per year | Outcome comparison |
| 15 | 5 – Comparativo | Win rate 2025 vs 2026 | `BarChart` (grouped) | wins/closed per year | Conversion comparison |
| 16 | 5 – Comparativo | Cobertura (utilities/países) 2025 vs 2026 | `BarChart` (grouped) | distinct utility/country per year | Reach comparison |

Tables:
- **Tabela de atenção (Seção 4):** open opportunities sorted by priority weight + quantity, flagged by days since `lastCustomerDiscussion` and out-of-scale `progress`.
- **Tabela comparativa 2025 × 2026 (Seção 5):** side-by-side metrics (total, open, wins, losses, win rate, open qty, coverage) for the two years.

Colors: reuse existing design tokens `--chart-1` (#ff6a00) through `--chart-5` (#8b5cf6), `--destructive` (#ef4444) [VERIFIED: index.css:87-91, 254-258]. Win/Loss/Open colors: Win=--chart-3 (#10b981), Loss=--destructive (#ef4444), Open=--chart-2 (#2563eb) [VERIFIED: useAMIReport.ts:49-53].

## PDF Export Strategy

**Primary (per D-07):** Browser print-to-PDF via Ctrl+P → "Salvar como PDF". The report container uses `@page { size: A4 portrait; margin: 12mm; }`. Each report page is a fixed `210mm × 297mm` block with `break-after: page`. Active filters are rendered into the document before print (D-09). Light mode is forced via `.report-force-light` for consistent print output [VERIFIED: index.css:234-265, 267-271].

Existing print CSS [VERIFIED: index.css:267-271]:
```css
@media print {
  body { background: #fff !important; }
  .report-force-light { box-shadow: none !important; }
  .pdf-page { break-after: page; page-break-after: always; margin: 0 !important; box-shadow: none !important; }
}
```

**Fallback (retained, not primary):** `jsPDF` + `html2canvas` programmatic export (existing pattern in `useAMIReport.ts:401-458`). The existing `handleExportPDF` creates `new jsPDF('p', 'mm', 'a4')`, iterates `.pdf-page` elements, renders each via `html2canvas` at `scale: 2`, and adds as `210 × 297` mm image [VERIFIED: useAMIReport.ts:408-449]. Per D-07 ("não depender de screenshots"), this fallback should be secondary to CSS print; the on-screen "Exportar PDF" button can either trigger the browser print (`window.print()`) or keep the html2canvas path as fallback.

**Recommendation:** Implement the report as a single print-ready DOM with `@page` CSS; expose a "Imprimir / Salvar como PDF" button calling `window.print()`. Keep `jsPDF`+`html2canvas` available as a fallback for environments where browser print is unreliable. Do not introduce `@react-pdf/renderer` (D-08: no new libraries; D-07: CSS print preferred).

## Filter Implementation Approach (D-09)

Filters: `product`, `ecosystem`, `utility`, `country`, `kam`, `technicalSalesGroup`. All client-side after `onSnapshot` load (volume manageable, D-11).

Implementation:
1. Build filter state (6 select fields using shadcn/ui `Select`, matching existing `ReportControls.tsx` pattern [VERIFIED: ReportControls.tsx:44-56]).
2. Derive unique options for each filter from the loaded `opportunities` array (mirrors `useOpportunities.uniqueUtilities` pattern [VERIFIED: useOpportunities.ts:52-58]).
3. Apply filters as `Array.filter` chain: match if filter is `'all'` OR field includes/equals filter value. For `technicalSalesGroup` use `.includes()` (existing pattern [VERIFIED: useOpportunities.ts:166]); for others use exact match or substring per field semantics.
4. Recompute all metrics, chart datasets, and tables from the filtered array via memoized selectors.
5. Render active filter labels inside the print document (e.g., a "Filtros ativos" strip at top of ReportPDF) so printed output reflects filtering (D-09).
6. `ownerId` scoping for non-admin users is applied at data-load time (D-10), not as a UI filter.

## A4 Print CSS Strategy (D-07)

- `@page { size: A4 portrait; margin: 12mm; }` — A4 portrait (210 × 297 mm), 12 mm margins.
- `.pdf-page { width: 210mm; height: 297mm; box-border; break-after: page; }` — fixed page size, explicit page breaks.
- `.report-force-light` forces light-mode CSS variables for print so dark themes don't invert the report [VERIFIED: index.css:234-265].
- Existing `@media print` block sets `body { background: #fff !important; }` and `.pdf-page { margin: 0 !important; box-shadow: none !important; }` [VERIFIED: index.css:267-271]. Extend this block with the `@page` rule.
- Avoid `vh`-based heights and scroll containers inside print pages; use fixed `mm` dimensions so content paginates predictably.
- Charts must render at print size; `recharts` `ResponsiveContainer` with explicit `height` and `isAnimationActive={false}` (as in PDFCharts.tsx) prevents animation/layout shift during print.

## Edge Case Handling (D-12)

| Edge Case | Handling | Source |
|-----------|----------|--------|
| Loading | Skeleton state while `loading === true`; existing `Loader2` + "Carregando report AMI" | useAMIReport.ts:50-62 |
| Query failure | `addToast('Erro ...', 'error')`; show empty-state UI rather than crash | useOpportunities.ts:44-47 |
| No opportunities | Empty-state charts/tables ("Sem dados", "Nenhuma oportunidade aberta") | ReportOverview.tsx:82,112,etc. |
| Null/empty fields | Coerce to `'Unknown'` / `'-'` / `0` via `String(opp[key] || 'Unknown').trim()` and `parseQty` | useAMIReport.ts:100,122-125,129 |
| Division by zero | `winRate = closed ? (wins/closed)*100 : 0`; rates show N/A when denominator zero (D-12) | useAMIReport.ts:329 |
| progress out of scale (>100 or <0) | Clamp to 0-100 before rendering progress bars; do not interpret as probability | D-05, D-12 |
| No lastCustomerDiscussion | Skip day-difference calc; treat as "no data" in attention table | D-05, D-12 |
| Period without data | Show "Sem dados para o período" empty state instead of blank chart | ReportOverview EmptyChart pattern |
| Filter with no matches | Empty state; metrics show zero | — |

## Files to Create / Modify / Delete

**Modify:**
- `apps/web/src/pages/AMIWinLossReport.tsx` — refactor page to annual report (metric cards 2026, ReportPDF with 5 sections, filters, print button); route `/AMIWinLossReport` unchanged [D-01]
- `apps/web/src/hooks/useAMIReport.ts` — add year partition (`yearStart == 2026` / `2025`), 2025 comparison, 6 filter dimensions, 16 chart datasets, attention table, comparison metrics; keep `isWin`/`isLoss`/`isOpen`, `onSnapshot`, jsPDF/html2canvas fallback [D-02, D-04, D-05, D-09, D-11]
- `apps/web/src/components/Report/ReportPDF.tsx` — refactor to 5 A4 sections, 16 charts, 2 tables, active-filters strip; keep `PDFPage`/`PDFSectionHeader`/`PDFKpi` primitives [D-06, D-07, D-09]
- `apps/web/src/components/Report/ReportControls.tsx` — add 6 filter Selects + print/export controls [D-09]
- `apps/web/src/pages/Reports.tsx` — update card label/description from "AMI Win/Loss Report" to "Relatório Anual" [D-01 navigation impact]
- `apps/web/src/components/Header.tsx` — update searchCatalog item label/path/description (line 26) [D-01]
- `apps/web/src/components/navigation/AppSidebar.tsx` — update nav item label (line 45) [D-01]
- `apps/web/src/styles/index.css` — add `@page { size: A4 portrait; margin: 12mm; }` to `@media print` block [D-07]

**Create:**
- `apps/web/src/components/Report/ReportFilters.tsx` — reusable filter component (product, ecosystem, utility, country, kam, technicalSalesGroup) [D-09]

**Delete:** None (no files removed; `ReportOverview.tsx` and `ReportPDF.tsx` are refactored in place, not deleted). No new route, no new collection, no new backend.

**Not changed:** `apps/web/src/routes/index.tsx` (route stays `/AMIWinLossReport`, line 68) [D-01]; `shared/types/crm/index.ts` and `shared/schemas/index.ts` (data model unchanged) [D-05]; Firebase Auth/security rules (unchanged) [D-10].

## Dependencies to Verify (No New Installations)

All required packages already exist in `apps/web/package.json` [VERIFIED: package.json]. No `npm install` is needed.

| Package | Version in package.json | Status | Legitimacy Verdict | Notes |
|---------|------------------------|--------|-------------------|-------|
| recharts | ^3.8.0 | Installed, imported in ReportOverview.tsx & PDFCharts.tsx | SUS ("too-new" publish 2026-11-29, but 72.7M/wk downloads, official repo) | Primary chart library (D-08) |
| jspdf | ^4.2.0 | Installed, imported in useAMIReport.ts | OK | PDF fallback |
| html2canvas | ^1.4.1 | Installed, imported in useAMIReport.ts | OK | PDF fallback (not primary per D-07) |
| firebase | ^12.7.0 | Installed, Auth + Firestore | SUS ("too-new" publish 2026-11-16, but 16.9M/wk downloads, official repo) | Data + auth layer (D-10, D-11) |
| date-fns | ^4.4.0 | Installed | — | Date parsing for lastCustomerDiscussion |
| react-router-dom | ^7.11.0 | Installed | — | Route unchanged |

**No new packages to install.** If any new package is considered during execution, it must pass `gsd-tools query package-legitimacy check` and `npm view <pkg> version` before being added.

## Common Pitfalls

### Pitfall 1: Relying on html2canvas screenshots as the primary PDF path
**What goes wrong:** Printed output is a rasterized screenshot, blurry at print resolution, and ignores CSS `@page` margins; violates D-07 ("Não depender de screenshots").
**Why it happens:** The existing `handleExportPDF` uses html2canvas (useAMIReport.ts:401-458); it's tempting to keep it as the main export.
**How to avoid:** Make CSS `@page` print the primary path (`window.print()`); keep html2canvas only as fallback. Verify the printed PDF is A4 portrait with 12 mm margins.
**Warning signs:** Blurry text in exported PDF; missing `@page` margin; content cut off at page edges.

### Pitfall 2: Cross-year duplication of opportunities
**What goes wrong:** A `yearStart=2026` opportunity appears in both 2026 and 2025 figures, inflating totals.
**Why it happens:** Misreading D-02 or using `yearEnd`/`createdAt` for year membership instead of `yearStart == ano`.
**How to avoid:** Partition strictly by `Number(o.yearStart) === 2026` vs `=== 2025`; no opportunity in both sets.
**Warning signs:** 2026 + 2025 totals exceed overall opportunities count.

### Pitfall 3: Division by zero in win rate / percentages
**What goes wrong:** `NaN` or `Infinity` displayed when `closed === 0` or a group has no opportunities.
**Why it happens:** Computing `wins / closed` without guarding `closed === 0`.
**How to avoid:** `closed ? (wins/closed)*100 : 0` or show "N/A" (D-12); guard every percentage and average.
**Warning signs:** `NaN` in chart tooltips or card values.

### Pitfall 4: SCP creeping into the report
**What goes wrong:** An SCP card, classification, or chart appears despite D-03 exclusion.
**Why it happens:** `scp` field exists on `Opportunity` (default 0); easy to aggregate unintentionally.
**How to avoid:** Never reference `scp` in any report computation or UI.
**Warning signs:** Any UI label or chart mentioning "SCP".

### Pitfall 5: `progress` misinterpreted as win probability
**What goes wrong:** `progress` (0-100) used as likelihood of winning.
**Why it happens:** Semantic confusion between progress and conversion probability.
**How to avoid:** Treat `progress` strictly as completion percentage; clamp out-of-scale values (D-05, D-12).
**Warning signs:** "Probability of win" labels anywhere.

### Pitfall 6: Dark theme bleeding into print
**What goes wrong:** Printed PDF has dark background/unreadable text because user theme is dark.
**Why it happens:** CSS variables follow `data-theme`; print doesn't force light mode.
**How to avoid:** Apply `.report-force-light` to the print container and set `color-scheme: light` [VERIFIED: index.css:234-265].
**Warning signs:** Black text on black background in printed PDF.

## Code Examples

### Example 1: Year partition + Win/Loss/Open metrics (2026 vs 2025)
// Source: adapted from apps/web/src/hooks/useAMIReport.ts:139-337 [VERIFIED patterns] and 19-CONTEXT.md D-02/D-04
```typescript
const data2026 = useMemo(() => currentData.filter((o) => Number(o.yearStart) === 2026), [currentData]);
const data2025 = useMemo(() => currentData.filter((o) => Number(o.yearStart) === 2025), [currentData]);

const metricsFor = (data: Opportunity[]) => {
  const total = data.length;
  const closed = data.filter((o) => !isOpen(o.businessStages, o.status)).length;
  const wins = data.filter((o) => isWin(o.businessStages, o.status)).length;
  const losses = data.filter((o) => isLoss(o.businessStages, o.status)).length;
  const open = data.filter((o) => isOpen(o.businessStages, o.status)).length;
  const winRate = closed ? (wins / closed) * 100 : 0;  // division-by-zero guard (D-12)
  return { total, open, closed, wins, losses, winRate };
};
```

### Example 2: recharts grouped bar for 2025×2026 comparison
// Source: adapts PDFCharts.tsx Bar pattern [VERIFIED: apps/web/src/components/Report/pdf/PDFCharts.tsx:7-16]
```tsx
<ResponsiveContainer width="100%" height={260}>
  <BarChart data={comparisonData} margin={{ left: 8, right: 16, top: 8, bottom: 8 }}>
    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
    <XAxis dataKey="metric" tickLine={false} axisLine={false} />
    <YAxis type="number" tickLine={false} axisLine={false} />
    <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
    <Bar dataKey="v2025" fill="var(--chart-1)" isAnimationActive={false} stackId="a" />
    <Bar dataKey="v2026" fill="var(--chart-3)" isAnimationActive={false} stackId="a" />
  </BarChart>
</ResponsiveContainer>
```

### Example 3: A4 print CSS
// Source: extends apps/web/src/styles/index.css:267-271 [VERIFIED]
```css
@media print {
  @page { size: A4 portrait; margin: 12mm; }
  body { background: #fff !important; }
  .report-force-light { box-shadow: none !important; }
  .pdf-page { width: 210mm; height: 297mm; break-after: page; page-break-after: always; margin: 0 !important; box-shadow: none !important; }
}
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| AMI Win/Loss report (single-year, snapshot-based) | Relatório Anual Dinâmico (2026 + 2025 comparison, A4 print) | Phase 19 | New report structure on existing route |
| jsPDF/html2canvas screenshot export (primary) | CSS `@page` browser print (primary), html2canvas fallback | Phase 19 (D-07) | Sharper print output, correct A4 margins |
| No filters on report | 6 client-side filters (product, ecosystem, utility, country, KAM, technicalSalesGroup) | Phase 19 (D-09) | Filterable executive report |

**Deprecated/outdated:**
- SCP-based pipeline classification: excluded entirely (D-03); do not reintroduce without confirming meaning/unit/currency.

## Assumptions Log

All claims in this research are either verified against the codebase/package.json or cited from CONTEXT.md. No `[ASSUMED]` claims remain. If the planner discovers a gap during planning, it should be logged here.

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| — | (none — all verified or cited) | — | — |

## Open Questions (RESOLVED)

1. **Should `window.print()` replace the existing "Exportar PDF" html2canvas button, or coexist?**
   RESOLVED: window.print() is primary per D-07; html2canvas retained as fallback in ReportControls.
   - What we know: D-07 mandates CSS print as primary and says "não depender de screenshots"; existing button uses html2canvas (useAMIReport.ts:401-458).
   - What was unclear: Whether to remove html2canvas export entirely or keep as fallback.
   - Resolution: Keep the button but wire it to `window.print()`; retain html2canvas code as a disabled/fallback path behind a feature flag.

2. **Are the 16 charts and 2 tables final, or is the exact mapping per section flexible?**
   RESOLVED: Chart Inventory in RESEARCH.md is the default mapping; section balance adjustable during implementation.
   - What we know: D-06 fixes 5 sections, 16 charts, 2 tables.
   - What was unclear: Precise chart-to-section assignment for charts 9-12 and 13-16.
   - Resolution: Use the Chart Inventory mapping above as the default; adjust section balance during implementation if a page overflows A4.

3. **Test framework: none configured (no `test` script in package.json).**
   RESOLVED: vitest selected (already in plan 19-01 Wave 0).
   - What we know: nyquist_validation is true in .planning/config.json [VERIFIED: config.json:11].
   - What was unclear: Which framework to add (vitest vs jest) and whether to add report unit tests in Wave 0.
   - Resolution: vitest selected; Wave 0 (plan 19-01) adds vitest setup and unit tests for year partition, classification, and filters.

## Environment Availability

This phase has no external dependencies beyond the project's own toolchain (Node/npm, Vite). All dependencies are already installed in node_modules.

| Dependency | Required By | Available | Version | Fallback |
|------------|------------|-----------|---------|----------|
| Node.js / npm | Build & install | ✓ | (project node_modules present) | — |
| Vite | Dev/build server | ✓ | ^7.2.4 | — |
| recharts | 16 charts | ✓ | ^3.8.0 | — (chart.js also in package.json) |
| jsPDF / html2canvas | PDF fallback | ✓ | ^4.2.0 / ^1.4.1 | Browser `@page` print (primary) |
| Firebase SDK | Auth + Firestore onSnapshot | ✓ | ^12.7.0 | — |

**Missing dependencies with no fallback:** none
**Missing dependencies with fallback:** none

## Validation Architecture

> `workflow.nyquist_validation` is `true` in `.planning/config.json` [VERIFIED: config.json:11], so this section is included.

### Test Framework
| Property | Value |
|----------|-------|
| Framework | None installed (no `test` script in package.json) [VERIFIED: package.json:7-10] |
| Config file | none |
| Quick run command | `npm run lint` + `npx tsc --noEmit` (type check) |
| Full suite command | `npm run build` (Vite production build) |

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| REQ (D-02) | yearStart == ano partitions 2026 vs 2025 | unit | (none yet — Wave 0 gap) | ❌ Wave 0 |
| REQ (D-04) | isWin/isLoss/isOpen substring classification | unit | (none yet — Wave 0 gap) | ❌ Wave 0 |
| REQ (D-07) | @page A4 portrait margin 12mm | visual/manual | Browser print to PDF | ⚠️ Manual UAT |
| REQ (D-12) | Division by zero → N/A; progress clamped | unit | (none yet — Wave 0 gap) | ❌ Wave 0 |

### Sampling Rate
- **Per task commit:** `npm run lint` and `npx tsc --noEmit`
- **Per wave merge:** `npm run build`
- **Phase gate:** Full build green + manual print-to-PDF UAT before `/gsd-verify-work`

### Wave 0 Gaps
- [ ] Test framework install (vitest recommended) — covers REQ D-02/D-04/D-12
- [ ] `tests/useAMIReport.test.ts` — year partition + classification unit tests
- [ ] `tests/report-filters.test.ts` — filter application unit tests
- [ ] No `test` script in package.json — add `vitest` run command

## Security Domain

> `security_enforcement` is not set to `false` in config, so this section is included.

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | yes | Firebase Auth (`useAuth`); any authenticated user can view (D-10) [VERIFIED: AuthContext.tsx:102-103] |
| V3 Session Management | yes (inherited) | Firebase session handling; no custom session logic |
| V4 Access Control | yes | `ownerId` scoping for non-admin; `isAdmin`/`userGroup` from AuthContext (D-10) [VERIFIED: AuthContext.tsx:102-103, useOpportunities.ts:23,62] |
| V5 Input Validation | yes | `opportunitySchema` Zod validation (progress 0-100, priority enum) [VERIFIED: shared/schemas/index.ts:82-110]; client-side filter inputs |
| V6 Cryptography | no | No cryptography in this phase; never hand-roll |

### Known Threat Patterns for this Stack

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Unauthenticated access to report data | Spoofing / Information Disclosure | Firebase Auth gate via `PrivateRoute` + `AuthProvider` (existing) [VERIFIED: routes/index.tsx:62-95, AuthContext.tsx] |
| Non-admin user viewing other users' opportunities | Information Disclosure | `ownerId` row-level filtering for non-admin (follow useOpportunities.ts pattern) [D-10] |
| XSS via opportunity description/competitors rendered in report | Tampering | React auto-escapes; sanitize any dynamic HTML; avoid `dangerouslySetInnerHTML` |
| Sensitive data in printed PDF left on shared printer | Information Disclosure | Operational (user responsibility); report marked "Confidential" in PDFPage footer [VERIFIED: PDFPrimitives.tsx:13] |

## Sources

### Primary (HIGH confidence)
- `apps/web/src/pages/AMIWinLossReport.tsx` — existing report page structure [VERIFIED]
- `apps/web/src/hooks/useAMIReport.ts` — isWin/isLoss/isOpen, onSnapshot, jsPDF+html2canvas export, metrics [VERIFIED]
- `apps/web/src/components/Report/ReportPDF.tsx`, `ReportOverview.tsx`, `ReportControls.tsx` — existing UI/recharts patterns [VERIFIED]
- `apps/web/src/components/Report/pdf/PDFPrimitives.tsx`, `PDFDataTable.tsx`, `PDFCharts.tsx` — print primitives [VERIFIED]
- `apps/web/src/hooks/useOpportunities.ts` — onSnapshot pattern, uniqueUtilities, ownerId/isAdmin scoping [VERIFIED]
- `shared/types/crm/index.ts` — Opportunity interface (verbatim fields) [VERIFIED: lines 3-31]
- `shared/schemas/index.ts` — opportunitySchema Zod validation [VERIFIED: lines 82-110]
- `apps/web/src/contexts/AuthContext.tsx` — isAdmin/userGroup/currentUser [VERIFIED: lines 102-103]
- `apps/web/src/styles/index.css` — CSS variables (--chart-1..5), .report-force-light, @media print [VERIFIED: lines 65-91, 234-271]
- `apps/web/package.json` — dependency versions [VERIFIED]
- `.planning/phases/19-implementacao-de-relatorio-anual-dinamico/19-CONTEXT.md` — decisions D-01 to D-12 [VERIFIED]
- `.planning/config.json` — nyquist_validation = true [VERIFIED]
- `gsd-tools query package-legitimacy check` — recharts/jspdf/html2canvas/firebase verdicts [VERIFIED]

### Secondary (MEDIUM confidence)
- None required; all library facts are confirmed by codebase usage or package.json.

### Tertiary (LOW confidence)
- None.

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — versions confirmed in package.json; usage confirmed by reading source files.
- Architecture: HIGH — based on existing codebase patterns and locked CONTEXT.md decisions.
- Pitfalls: HIGH — derived from existing code behavior and explicit D-01 to D-12 constraints.

**Research date:** 2026-12-07
**Valid until:** 30 days (stable stack; no new dependencies)

## RESEARCH COMPLETE
