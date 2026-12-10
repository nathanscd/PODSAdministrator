# Phase 20: Refatoração completa do AMI Win/Loss Report - Pattern Map

**Mapped:** 2026-12-10
**Files analyzed:** 9 (5 existing to modify, 4 existing to reuse as-is)
**Analogs found:** 7 / 9

## File Classification

| New/Modified File | Role | Data Flow | Closest Analog | Match Quality |
|-------------------|------|-----------|----------------|---------------|
| `apps/web/src/pages/AMIWinLossReport.tsx` | page/container | request-response | itself (current A4 version) | exact |
| `apps/web/src/components/Report/AMIBIDashboard.tsx` | component | CRUD | `apps/web/src/pages/Initial.tsx` (dashboard home) | role-match |
| `apps/web/src/components/Report/ReportPDF.tsx` | component/view | file-I/O | itself (existing A4 print) | exact |
| `apps/web/src/components/Report/ReportControls.tsx` | component/container | request-response | itself (existing filter controls) | exact |
| `apps/web/src/components/Report/ReportFilters.tsx` | component | request-response | itself (existing filter selects) | exact |
| `apps/web/src/hooks/useAMIReport.ts` | hook | CRUD + event-driven | itself (existing hook) | exact |
| `apps/web/src/utils/opportunityClassification.ts` | utility | transform | itself (existing utility) | exact |
| `apps/web/src/types.ts` | config/type | N/A | itself (existing types) | exact |
| `apps/web/src/components/Report/AMIBIDashboard.test.ts` (new) | test | request-response | `apps/web/src/hooks/useAMIReport.test.ts` | role-match |

## Pattern Assignments

---

### `apps/web/src/pages/AMIWinLossReport.tsx` (page/container, request-response)

**Analog:** itself — `apps/web/src/pages/AMIWinLossReport.tsx` (current 226-line A4 page)

**Role:** Top-level page component at route `/AMIWinLossReport`. Wraps `useAMIReport()` hook, renders loading/error/empty states, metric cards, `ReportControls`, and the primary dashboard view.

**Imports pattern** (lines 1-11):
```typescript
'use client';

import React from 'react';
import { Briefcase, Activity, Trophy, XCircle, Target, ShieldCheck, TrendingUp, Loader2 } from 'lucide-react';
import PageTransition from '../components/PageTransition';
import { useAMIReport } from '../hooks/useAMIReport';
import { ReportPDF } from '../components/Report/ReportPDF';
import { ReportControls } from '../components/Report/ReportControls';
import { Badge } from '../components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';
```

**Auth pattern:** Route is guarded by `PrivateRoute` in `apps/web/src/routes/index.tsx:62-65`. No additional auth check needed in the page itself — `useAuth()` is used inside `useAMIReport.ts` for `ownerId` scoping.

**Loading / Error / Empty state pattern** (lines 56-96):
```typescript
if (loading) {
  return (
    <PageTransition>
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--card)] px-8 py-10 shadow-[var(--shadow-subtle)]">
          <Loader2 className="size-6 animate-spin text-[var(--primary)]" />
          <p className="text-sm font-medium text-[var(--foreground)]">Carregando Relatório Anual 2026</p>
          <p className="text-xs text-[var(--muted-foreground)]">Consolidando oportunidades de 2026 e 2025...</p>
        </div>
      </PageTransition>
    );
  );
}

if (error) {
  return (
    <PageTransition>
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-[var(--destructive)] bg-[var(--card)] px-8 py-10 shadow-[var(--shadow-subtle)] text-center">
          <XCircle className="size-6 text-[var(--destructive)]" />
          <p className="text-sm font-medium text-[var(--foreground)]">Erro ao carregar o relatório</p>
          <p className="text-xs text-[var(--muted-foreground)]">{error}</p>
        </div>
      </PageTransition>
    );
  );
}

if (filtered2026.length === 0) {
  return (
    <PageTransition>
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--card)] px-8 py-10 shadow-[var(--shadow-subtle)] text-center">
          <ShieldCheck className="size-6 text-[var(--muted-foreground)]" />
          <p className="text-sm font-medium text-[var(--foreground)]">Nenhuma oportunidade para 2026</p>
          <p className="text-xs text-[var(--muted-foreground)]">Ajuste os filtros ou verifique se existem oportunidades com yearStart=2026.</p>
        </div>
      </PageTransition>
    );
  );
}
```

**Metric card pattern** (lines 98-148): Inline metric cards using shadcn/ui `Card` + `CardHeader` + `CardContent`, with lucide-react icons and CSS variable tones:
```typescript
const metricCards = [
  {
    title: t.opp.total || 'Total',
    value: metrics2026.total,
    hint: `${metrics2026.coverage} utilidades`,
    icon: Briefcase,
    tone: 'text-[var(--primary)] bg-[var(--primary)]/10 ring-[var(--primary)]/15',
  },
  // ... Andamento, Ganhas, Perdidas, Conversão, Homologação, Progresso Médio
];

{metricCards.map((item) => {
  const Icon = item.icon;
  return (
    <Card key={item.title} className="bg-[var(--card)]">
      <CardHeader className="pb-2">
        <CardDescription>{item.title}</CardDescription>
        <div className="flex items-start justify-between gap-3">
          <CardTitle className="text-2xl font-semibold tracking-tight">{item.value}</CardTitle>
          <div className={`flex size-9 items-center justify-center rounded-xl ring-1 ${item.tone}`}>
            <Icon className="size-4" />
          </div>
        </div>
      </CardHeader>
      <CardContent className="pt-0">
        <p className="text-xs text-[var(--muted-foreground)]">{item.hint}</p>
      </CardContent>
    </Card>
  );
})}
```

**Page layout pattern** (lines 150-225): Header with badge + title + description, filter controls, then grid of metric cards followed by the report view (currently `ReportPDF`, to be replaced with `AMIBIDashboard`):
```typescript
return (
  <PageTransition>
    <div className="space-y-6">
      <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
        <div className="space-y-2">
          <Badge variant="outline" className="w-fit rounded-full px-3 py-1 text-[var(--muted-foreground)]">
            <TrendingUp className="size-3.5" />
            Relatório Anual 2026
          </Badge>
          <h1 className="text-2xl font-semibold tracking-tight text-[var(--foreground)] sm:text-3xl">
            Relatório Anual — Desempenho de Oportunidades
          </h1>
          <p className="max-w-3xl text-sm text-[var(--muted-foreground)]">
            Ano de referência: 2026 · Comparativo final com 2025 · Dados em tempo real via Firestore
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={resetFilters}
            className="text-xs text-[var(--muted-foreground)] hover:text-[var(--foreground)] underline"
          >
            Limpar filtros
          </button>
        </div>
      </div>

      <ReportControls
        filterOptions={filterOptions}
        activeFilters={filterState}
        onFilterChange={setFilter}
        onFilterReset={resetFilters}
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-7">
        {metricCards.map(...)}
      </div>

      {/* Replace ReportPDF with AMIBIDashboard in Phase 20 */}
      <AMIBIDashboard ... />
    </div>
  </PageTransition>
);
```

**Filter options pattern** (lines 37-54): Distinct values per dimension built from filtered data:
```typescript
const filterOptions = React.useMemo(() => {
  const distinct = (key: string) => {
    const values = new Set<string>();
    filtered2026.forEach((o) => {
      const v = String((o as any)[key] || '').trim();
      if (v) values.add(v);
    });
    return Array.from(values).sort().map((v) => ({ label: v, value: v }));
  };
  return {
    product: distinct('product'),
    ecosystem: distinct('ecosystem'),
    utility: distinct('utility'),
    country: distinct('country'),
    kam: distinct('kam'),
    technicalSalesGroup: distinct('technicalSalesGroup'),
  };
}, [filtered2026]);
```

**Hook usage pattern** (lines 13-34): Destructure everything from `useAMIReport()`:
```typescript
const report = useAMIReport();
const {
  data2026, data2025, filtered2026, filtered2025,
  metrics2026, metrics2025, loading, error,
  filterState, setFilter, resetFilters,
  businessStageData, ecosystemData, utilitiesCountData,
  countryData, priorityData, attentionTable,
  isWin, t,
} = report;
```

**Recommended refactor:** Replace `<ReportPDF ... />` with `<AMIBIDashboard ... />` passing `opportunities={filterState.year === "2025" ? data2025 : data2026}`, `teamUsers`, `teamTitle`, `isWin`, `isLoss`, `isOpen`, `filterState`, `setFilter`, `resetFilters`, `filtered2025`.

---

### `apps/web/src/components/Report/AMIBIDashboard.tsx` (component, CRUD)

**Analog:** `apps/web/src/pages/Initial.tsx` (dashboard home page with recharts charts + metric cards + team presentation). `AMIBIDashboard.tsx` is already built (836 lines) but unwired — this is the primary deliverable to wire in.

**Imports pattern** (lines 1-43):
```typescript
import React, { useMemo, useState } from "react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid,
  ResponsiveContainer, Tooltip,
} from "recharts";
import {
  Activity, Briefcase, Building2, CheckCircle2, CircleDashed,
  Search, Trophy, Users, XCircle,
} from "lucide-react";
import type { Opportunity } from "../../types";
import type { ReportTeamMember } from "../../hooks/useAMIReport";
import { Avatar, AvatarFallback, AvatarImage } from "../ui/avatar";
import { Badge } from "../ui/badge";
import {
  Card, CardContent, CardDescription, CardHeader, CardTitle,
} from "../ui/card";
import { Input } from "../ui/input";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "../ui/select";
import { Button } from "../ui/button";
import { Separator } from "../ui/separator";
```

**Component props interface** (lines 44-55):
```typescript
interface AMIBIDashboardProps {
  opportunities: Opportunity[];
  teamUsers: ReportTeamMember[];
  teamTitle: string;
  isWin: (stage?: string, status?: string) => boolean;
  isLoss: (stage?: string, status?: string) => boolean;
  isOpen: (stage?: string, status?: string) => boolean;
  filterState: Record<string, string>;
  setFilter: (key: string, value: string) => void;
  resetFilters: () => void;
  filtered2025: Opportunity[];
}
```

**Group structure constant** (line 57):
```typescript
const GROUPS = ["1st Group", "2nd Group", "3rd Group", "4th Group"];
const fmt = (value: number) => value.toLocaleString("pt-BR");
```

**Group matching logic** (lines 102-110): Normalizes `technicalSalesGroup` by removing non-alphanumeric chars and lowercasing:
```typescript
function groupFor(opportunity: Opportunity) {
  const value = String(opportunity.technicalSalesGroup || "").trim();
  const match = GROUPS.find(
    (group) =>
      value.toLowerCase().includes(group.slice(0, 3).toLowerCase()) ||
      value.toLowerCase().includes(group.toLowerCase()),
  );
  return match || "Sem grupo atribuído";
}
```

**Team member matching** (lines 85-93): Finds user whose `technicalSalesGroup` normalizes to the group name:
```typescript
function memberForGroup(teamUsers: ReportTeamMember[], group: string) {
  const normalized = group.toLowerCase().replace(/[^a-z0-9]/g, "");
  return teamUsers.find((member) => {
    const memberGroup = String(member.technicalSalesGroup || "")
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "");
    return memberGroup === normalized;
  });
}
```

**Aggregation helper** (lines 70-83): Counts by field (utility, businessStages, ecosystem), returns sorted `{name, value}` array:
```typescript
function aggregate(
  opportunities: Opportunity[],
  field: "utility" | "businessStages" | "ecosystem",
) {
  const counts = new Map<string, number>();
  opportunities.forEach((opportunity) => {
    const raw = opportunity[field];
    const name = String(raw || "").trim() || "Não informado";
    counts.set(name, (counts.get(name) || 0) + 1);
  });
  return Array.from(counts, ([name, value]) => ({ name, value })).sort(
    (a, b) => b.value - a.value || a.name.localeCompare(b.name, "pt-BR"),
  );
}
```

**recharts HorizontalBars pattern** (lines 112-173) — the core chart pattern to reuse:
```typescript
const HorizontalBars: React.FC<{
  data: Array<{ name: string; value: number }>;
  total: number;
  color?: string;
}> = ({ data, total, color = "var(--primary)" }) => (
  <div className="h-[300px] w-full">
    <ResponsiveContainer width="100%" height="100%">
      <BarChart
        data={data}
        layout="vertical"
        margin={{ top: 8, right: 48, bottom: 8, left: 8 }}
      >
        <CartesianGrid
          stroke="var(--border)"
          horizontal={false}
          strokeDasharray="3 3"
        />
        <XAxis
          type="number"
          allowDecimals={false}
          tick={{ fill: "var(--muted-foreground)", fontSize: 11 }}
        />
        <YAxis
          type="category"
          dataKey="name"
          width={150}
          tick={{ fill: "var(--foreground)", fontSize: 11 }}
          tickFormatter={(value: string) =>
            value.length > 20 ? `${value.slice(0, 19)}…` : value
          }
        />
        <Tooltip
          formatter={(value, _name, item) => {
            const count = Number(value);
            const percentage = total > 0 ? (count / total) * 100 : 0;
            return [
              `${fmt(count)} oportunidades — ${percentage.toFixed(1).replace(".", ",")}%`,
              String(item?.payload?.name || ""),
            ];
          }}
          contentStyle={{
            background: "var(--card)",
            border: "1px solid var(--border)",
            borderRadius: 12,
            color: "var(--foreground)",
          }}
        />
        <Bar
          dataKey="value"
          fill={color}
          radius={[0, 6, 6, 0]}
          label={{
            position: "right",
            fill: "var(--foreground)",
            fontSize: 11,
            formatter: (value: unknown) => fmt(Number(value)),
          }}
        />
      </BarChart>
    </ResponsiveContainer>
  </div>
);
```

**Usage in component** (lines 535-577): Three charts in a grid — utilities, business stages, ecosystems:
```typescript
<Card>
  <CardHeader>
    <CardTitle>Customers / Utilities</CardTitle>
    <CardDescription>...</CardDescription>
  </CardHeader>
  <CardContent>
    <HorizontalBars
      data={utilityData.slice(0, 12)}
      total={opportunities.length}
    />
  </CardContent>
</Card>
<Card>
  <CardHeader>
    <CardTitle>Business Stages</CardTitle>
    <CardDescription>...</CardDescription>
  </CardHeader>
  <CardContent>
    <HorizontalBars
      data={stageData.slice(0, 12)}
      total={opportunities.length}
      color="var(--chart-2)"
    />
  </CardContent>
</Card>
<Card className="lg:col-span-2">
  <CardHeader>
    <CardTitle>Ecosystems</CardTitle>
    <CardDescription>...</CardDescription>
  </CardHeader>
  <CardContent>
    <HorizontalBars
      data={ecosystemData.slice(0, 12)}
      total={opportunities.length}
      color="var(--chart-4)"
    />
  </CardContent>
</Card>
```

**Metric cards grid pattern** (lines 458-523): 8 metric cards (Total, Wins, Losses, Open, Closed, Win Rate, Customers/Utilities) using shadcn/ui `Card`:
```typescript
<div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
  {[
    {
      title: "Total de oportunidades",
      value: fmt(opportunities.length),
      description: "Carteira no recorte selecionado.",
      icon: Briefcase,
    },
    {
      title: "Oportunidades ganhas",
      value: fmt(wins.length),
      description: "Registros classificados como Win.",
      icon: Trophy,
    },
    {
      title: "Oportunidades perdidas",
      value: fmt(losses.length),
      description: "Registros classificados como Loss.",
      icon: XCircle,
    },
    {
      title: "Oportunidades abertas",
      value: fmt(opens.length),
      description: "Sem resultado comercial encerrado.",
      icon: CircleDashed,
    },
    {
      title: "Oportunidades encerradas",
      value: `${fmt(closed)} (${fmt(wins.length)} ganhas + ${fmt(losses.length)} perdidas)`,
      description: "População utilizada no Win Rate.",
      icon: CheckCircle2,
    },
    {
      title: "Win Rate",
      value: `${winRate.toFixed(1).replace(".", ",")}%`,
      description: `Wins / (Wins + Losses): ${fmt(wins.length)} / ${fmt(closed)}.`,
      icon: Activity,
    },
    {
      title: "Customers / Utilities",
      value: fmt(utilities.size),
      description: "Utilities distintas pelo campo utility.",
      icon: Building2,
    },
  ].map((metric) => {
    const Icon = metric.icon;
    return (
      <Card key={metric.title}>
        <CardHeader className="pb-2">
          <CardDescription>{metric.title}</CardDescription>
          <CardTitle className="flex items-center justify-between">
            <span>{metric.value}</span>
            <Icon className="size-5 text-[var(--muted-foreground)]" />
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-xs text-[var(--muted-foreground)]">
            {metric.description}
          </p>
        </CardContent>
      </Card>
    );
  })}
</div>
```

**4-group structure cards pattern** (lines 391-454): Group cards with avatar + member name/email + utilities badges:
```typescript
<div className="grid gap-4 md:grid-cols-2">
  {orderedGroups
    .filter((group) => GROUPS.includes(group.name))
    .map((group) => (
      <Card key={group.name}>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle>{group.name}</CardTitle>
            <Badge variant="secondary">{fmt(group.records.length)} oportunidades</Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {group.member ? (
            <div className="flex items-center gap-3">
              <Avatar>
                <AvatarImage src={group.member.photoURL} alt={group.member.name} />
                <AvatarFallback>{initials(group.member.name)}</AvatarFallback>
              </Avatar>
              <div className="min-w-0">
                <p className="text-xs text-[var(--muted-foreground)]">Responsável</p>
                <p className="truncate text-sm font-semibold">{group.member.name}</p>
                <p className="truncate text-xs text-[var(--muted-foreground)]">{group.member.email}</p>
              </div>
            </div>
          ) : (
            <p className="text-sm text-[var(--muted-foreground)]">Responsável não identificado.</p>
          )}
          <Separator />
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-[var(--muted-foreground)]">
              Utilities presentes na carteira
            </p>
            {group.utilitiesInGroup.length ? (
              <div className="flex flex-wrap gap-2">
                {group.utilitiesInGroup.map((utility) => (
                  <Badge key={utility} variant="outline">{utility}</Badge>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[var(--muted-foreground)]">Nenhuma Utility atribuída no recorte.</p>
            )}
          </div>
        </CardContent>
      </Card>
    ))}
</div>
```

**Win/Loss per group pattern** (lines 579-701): Per-group Win/Loss/Open breakdown with detailed opportunity lists (top 20 each):
```typescript
<section className="space-y-4">
  <div>
    <h2 className="text-xl font-semibold">Win/Loss por grupo</h2>
    <p className="text-sm text-[var(--muted-foreground)]">
      Win / Loss / Open — classificação reutilizada da página de Opportunities.
    </p>
  </div>
  {orderedGroups.map((group) => {
    const denominator = group.wins.length + group.losses.length;
    const winRateGroup = denominator > 0 ? (group.wins.length / denominator) * 100 : 0;
    const lossRateGroup = denominator > 0 ? (group.losses.length / denominator) * 100 : 0;
    return (
      <Card key={group.name}>
        <CardHeader>
          <div className="flex items-center justify-between gap-3">
            <div>
              <CardTitle>{group.name}</CardTitle>
              <CardDescription>
                {group.member ? `Responsável: ${group.member.name}` : "Responsável não identificado"}
              </CardDescription>
            </div>
            <Badge variant="outline">{fmt(denominator)} encerradas</Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4">
              <p className="text-sm text-[var(--muted-foreground)]">Win</p>
              <p className="text-2xl font-semibold text-emerald-500">{fmt(group.wins.length)}</p>
              <p className="text-xs text-[var(--muted-foreground)]">{winRateGroup.toFixed(1).replace(".", ",")}% de {fmt(denominator)} encerradas</p>
            </div>
            <div className="rounded-xl border border-red-500/20 bg-red-500/5 p-4">
              <p className="text-sm text-[var(--muted-foreground)]">Loss</p>
              <p className="text-2xl font-semibold text-red-500">{fmt(group.losses.length)}</p>
              <p className="text-xs text-[var(--muted-foreground)]">{lossRateGroup.toFixed(1).replace(".", ",")}% de {fmt(denominator)} encerradas</p>
            </div>
            <div className="rounded-xl border border-[var(--border)] bg-[var(--muted)]/30 p-4">
              <p className="text-sm text-[var(--muted-foreground)]">Open</p>
              <p className="text-2xl font-semibold">{fmt(group.open.length)}</p>
              <p className="text-xs text-[var(--muted-foreground)]">Não entra no Win/Loss Rate.</p>
            </div>
          </div>
          {/* detailed lists for Wins and Losses, top 20 each */}
          <div className="grid gap-4 lg:grid-cols-2">
            {[
              { title: "Wins", records: group.wins, tone: "text-emerald-500" },
              { title: "Losses", records: group.losses, tone: "text-red-500" },
            ].map((list) => (
              <div key={list.title}>
                <h3 className={`mb-2 text-sm font-semibold ${list.tone}`}>
                  {list.title} ({fmt(list.records.length)})
                </h3>
                <div className="divide-y rounded-xl border border-[var(--border)]">
                  {list.records.length ? (
                    list.records.slice(0, 20).map((opportunity) => (
                      <div key={opportunity.id} className="p-3">
                        <p className="text-sm font-medium">{opportunity.description || "Oportunidade sem descrição"}</p>
                        <p className="mt-1 text-xs text-[var(--muted-foreground)]">
                          {opportunity.utility || "Utility não informada"} · {opportunity.product || "Produto não informado"} · {opportunity.businessStages || "Business Stage não informado"}
                        </p>
                        {opportunity.reasonWinLoss && (
                          <p className="mt-1 text-xs">Motivo: {opportunity.reasonWinLoss}</p>
                        )}
                      </div>
                    ))
                  ) : (
                    <p className="p-4 text-sm text-[var(--muted-foreground)]">
                      Nenhuma oportunidade {list.title === "Wins" ? "ganha" : "perdida"} neste grupo.
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    );
  })}
</section>
```

**Searchable opportunity table pattern** (lines 703-809): Search input + result filter + group filter selects + "Load more" pagination:
```typescript
<Card>
  <CardHeader>
    <CardTitle>Todas as oportunidades</CardTitle>
    <CardDescription>Lista única, ordenada pela sequência dos grupos. Inclui Win, Loss e Open.</CardDescription>
  </CardHeader>
  <CardContent className="space-y-4">
    <div className="grid gap-3 md:grid-cols-3">
      <div className="relative">
        <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--muted-foreground)]" />
        <Input
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Buscar oportunidade ou Utility"
          className="pl-9"
        />
      </div>
      <Select value={resultFilter} onValueChange={setResultFilter}>
        <SelectTrigger>
          <SelectValue placeholder="Resultado" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">Todos os resultados</SelectItem>
          <SelectItem value="win">Win</SelectItem>
          <SelectItem value="loss">Loss</SelectItem>
          <SelectItem value="open">Open</SelectItem>
        </SelectContent>
      </Select>
      <Select value={groupFilter} onValueChange={setGroupFilter}>
        <SelectTrigger>
          <SelectValue placeholder="Grupo" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">Todos os grupos</SelectItem>
          {orderedGroups.map((group) => (
            <SelectItem key={group.name} value={group.name}>{group.name}</SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
    <div className="divide-y rounded-xl border border-[var(--border)]">
      {completeList.slice(0, visibleCount).map((opportunity) => {
        const result = resultLabel(opportunity, props);
        return (
          <div
            key={opportunity.id}
            className="flex flex-col gap-3 p-4 transition-colors hover:bg-[var(--muted)]/30 sm:flex-row sm:items-start sm:justify-between"
          >
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold">{opportunity.description || "Oportunidade sem descrição"}</p>
              <p className="mt-1 text-xs text-[var(--muted-foreground)]">
                {opportunity.utility || "Utility não informada"} · {opportunity.product || "Produto não informado"} · {opportunity.ecosystem || "Ecosystem não informado"}
              </p>
              <p className="mt-1 text-xs text-[var(--muted-foreground)]">{opportunity.businessStages || "Business Stage não informado"}</p>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2">
              <Badge variant="outline">{groupFor(opportunity)}</Badge>
              <Badge variant={result === "win" ? "default" : result === "loss" ? "destructive" : "secondary"}>
                {result === "win" ? "Win" : result === "loss" ? "Loss" : "Open"}
              </Badge>
            </div>
          </div>
        );
      })}
      {completeList.length === 0 && (
        <p className="p-6 text-center text-sm text-[var(--muted-foreground)]">Nenhuma oportunidade corresponde aos filtros.</p>
      )}
    </div>
    {visibleCount < completeList.length && (
      <Button variant="outline" onClick={() => setVisibleCount((count) => count + 30)}>
        Carregar mais ({fmt(completeList.length - visibleCount)} restantes)
      </Button>
    )}
  </CardContent>
</Card>
```

**Year comparison pattern** (lines 811-833): Shown only when `filterState.year === "all"`:
```typescript
{yearComparisons.length > 0 && props.filterState.year === "all" && (
  <section>
    <Card>
      <CardHeader>
        <CardTitle>Comparativo 2025 × 2026</CardTitle>
        <CardDescription>Comparação apresentada somente no recorte agregado solicitado.</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-3 gap-3 text-sm">
          {yearComparisons.map((row) => (
            <React.Fragment key={row.label}>
              <span>{row.label}</span>
              <strong>{fmt(row.v2025)}</strong>
              <strong>{fmt(row.v2026)}</strong>
            </React.Fragment>
          ))}
        </div>
      </CardContent>
    </Card>
  </section>
)}
```

**Internal state pattern** (lines 176-180): Local UI state within the dashboard:
```typescript
const [search, setSearch] = useState("");
const [resultFilter, setResultFilter] = useState("all");
const [groupFilter, setGroupFilter] = useState("all");
const [visibleCount, setVisibleCount] = useState(30);
```

---

### `apps/web/src/components/Report/ReportPDF.tsx` (component/view, file-I/O)

**Analog:** itself — existing 309-line A4 print renderer with 5 sections, 16 charts, 2 tables. Kept as print/export fallback.

**Props interface** (lines 8-36):
```typescript
interface ReportPDFProps {
  data2026: Opportunity[];
  data2025: Opportunity[];
  filtered2026: Opportunity[];
  filtered2025: Opportunity[];
  metrics2026: { total: number; open: number; closed: number; wins: number; losses: number; winRate: number; openQty: number; wonQty: number; coverage: number; countries: number; homologationRate: number; avgProgress: number; };
  metrics2025: { /* same shape */ };
  filterState: { product: string; ecosystem: string; utility: string; country: string; kam: string; technicalSalesGroup: string; };
  setFilter: (key: string, value: string) => void;
  resetFilters: () => void;
  businessStageData: Array<{ name: string; value: number }>;
  ecosystemData: Array<{ name: string; value: number }>;
  utilitiesCountData: Array<{ name: string; value: number }>;
  countryData: Array<{ name: string; value: number }>;
  priorityData: Array<{ name: string; value: number }>;
  attentionTable: Opportunity[];
  isWin: (stage?: string, status?: string) => boolean;
}
```

**Color palette pattern** (lines 41-46): CSS variable colors for charts:
```typescript
const activeColors = {
  Win: 'var(--chart-3)',
  Loss: 'var(--destructive)',
  Open: 'var(--chart-2)',
};
const palette = ['var(--chart-1)', 'var(--chart-2)', 'var(--chart-3)', 'var(--chart-4)', 'var(--chart-5)', 'var(--muted-foreground)'];
```

**Print button pattern** (from `ReportControls.tsx:35-54`): `window.print()` button with `Printer` icon:
```typescript
<Button variant="default" onClick={() => window.print()} className="flex items-center gap-2">
  <Printer className="size-4" /> Imprimir PDF
</Button>
```

---

### `apps/web/src/components/Report/ReportControls.tsx` (component/container, request-response)

**Analog:** itself — existing filter controls wrapper with print/export buttons.

**Props interface** (lines 7-14):
```typescript
interface ReportControlsProps {
  filterOptions: Record<string, { label: string; value: string }[]>;
  activeFilters: Record<string, string>;
  onFilterChange: (key: string, value: string) => void;
  onFilterReset: () => void;
  onExportPDF?: () => void;
  isExporting?: boolean;
}
```

**Component structure** (lines 25-57): Card wrapping `ReportFilters` + print/export controls:
```typescript
<Card className="border-[var(--border)] bg-[var(--card)] shadow-[var(--shadow-subtle)]">
  <CardContent className="p-4">
    <ReportFilters
      filterOptions={filterOptions}
      activeFilters={activeFilters}
      onFilterChange={onFilterChange}
      onFilterReset={onFilterReset}
    />

    <div className="mt-4 flex items-center gap-2">
      <Button variant="default" onClick={() => window.print()} className="flex items-center gap-2">
        <Printer className="size-4" /> Imprimir PDF
      </Button>
      {onExportPDF && (
        <Button variant="outline" onClick={onExportPDF} disabled={isExporting} className="flex items-center gap-2">
          {isExporting ? <RefreshCw className="size-4 animate-spin" /> : <FileDown className="size-4" />}
          {isExporting ? 'Exportando...' : 'Exportar PDF'}
        </Button>
      )}
    </div>
  </CardContent>
</Card>
```

---

### `apps/web/src/components/Report/ReportFilters.tsx` (component, request-response)

**Analog:** itself — existing 6-dimension filter selects with chips.

**Filter keys and labels** (lines 18-34):
```typescript
const FILTER_LABELS: Record<string, string> = {
  product: "Produto",
  ecosystem: "Ecossistema",
  utility: "Utilidade",
  country: "País",
  kam: "KAM",
  technicalSalesGroup: "Equipe Técnica",
};

const FILTER_KEYS: string[] = ["product", "ecosystem", "utility", "country", "kam", "technicalSalesGroup"];
```

**Select per dimension pattern** (lines 49-74): shadcn/ui `Select` with "Todos" option + dynamic options:
```typescript
<div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
  {FILTER_KEYS.map((key) => {
    const options = filterOptions[key] || [];
    const value = activeFilters[key] || "all";
    const label = FILTER_LABELS[key];
    return (
      <Select key={key} value={value} onValueChange={(v) => onFilterChange(key, v ?? "")}>
        <SelectTrigger className="w-full bg-[var(--background)]">
          <SelectValue placeholder={label} />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">Todos</SelectItem>
          {options.map((o) => (
            <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
          ))}
        </SelectContent>
      </Select>
    );
  })}
</div>
```

**Active filter chips pattern** (lines 77-109): Chips with individual remove + reset all:
```typescript
{activeFilterEntries.length > 0 && (
  <div className="flex flex-wrap items-center gap-2">
    <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--muted-foreground)]">Filtros ativos</p>
    {activeFilterEntries.map(([key, value]) => (
      <span key={key} className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[var(--muted)]/20 text-[10px] border border-[var(--border)]/30">
        <span className="font-semibold text-[var(--muted-foreground)]">{FILTER_LABELS[key]}</span>
        : <span className="text-[var(--foreground)]">{value}</span>
        <button onClick={(e) => { e.preventDefault(); onFilterChange(key, "all"); }} className="ml-1 p-0.5 rounded hover:bg-[var(--muted)]/30 text-[var(--muted-foreground)]">×</button>
      </span>
    ))}
    <button onClick={onFilterReset} className="ml-2 text-xs text-[var(--muted-foreground)] hover:text-[var(--foreground)] underline">Limpar filtros</button>
  </div>
)}
```

---

### `apps/web/src/hooks/useAMIReport.ts` (hook, CRUD + event-driven)

**Analog:** itself — existing 613-line hook. No close analog needed, but `useDashboard` used by `Initial.tsx` is a similar data-loading hook pattern.

**Firebase onSnapshot pattern** (lines 68-101): Admin/all vs ownerId-scoped queries:
```typescript
useEffect(() => {
  let q;
  if (isAdmin && user) {
    q = query(collection(db, "opportunities"));
  } else if (user) {
    // D-10: ownerId scoping for non-admin users
    q = query(
      collection(db, "opportunities"),
      where("ownerId", "==", user.uid),
    );
  } else {
    setLoading(false);
    return;
  }

  const unsubscribe = onSnapshot(
    q,
    (snapshot) => {
      const docs = snapshot.docs.map(
        (d) => ({ id: d.id, ...d.data() }) as Opportunity,
      );
      setData(docs);
      setLoading(false);
      setError(null);
    },
    (err) => {
      console.error(err);
      setError(err.message);
      setLoading(false);
      addToast("Erro ao carregar oportunidades.", "error");
    },
  );
  return unsubscribe;
}, [isAdmin, user]);
```

**Year partition pattern** (lines 104-111): `yearStart == ano`, no cross-year duplication:
```typescript
const data2026 = useMemo(
  () => data.filter((o) => Number(o.yearStart) === 2026),
  [data],
);
const data2025 = useMemo(
  () => data.filter((o) => Number(o.yearStart) === 2025),
  [data],
);
```

**Filter state interface** (lines 47-65): 6 dimensions + result + year:
```typescript
const [filterState, setFilterState] = useState<{
  year: string;
  product: string;
  ecosystem: string;
  utility: string;
  country: string;
  kam: string;
  technicalSalesGroup: string;
  result: string;
}>({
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

**Filter application pattern** (lines 138-201): Case-insensitive substring match, all dimensions AND-ed:
```typescript
const applyFilters = useMemo(
  () => (opps: Opportunity[]) => {
    const { product, ecosystem, utility, country, kam, technicalSalesGroup, result } = filterState;
    return opps.filter((opportunity) => {
      const matchProduct = product === "all" || String(opportunity.product || "").toLowerCase().includes(product.toLowerCase());
      const matchEcosystem = ecosystem === "all" || String(opportunity.ecosystem || "").toLowerCase().includes(ecosystem.toLowerCase());
      const matchUtility = utility === "all" || String(opportunity.utility || "").toLowerCase().includes(utility.toLowerCase());
      const matchCountry = country === "all" || String(opportunity.country || "").toLowerCase().includes(country.toLowerCase());
      const matchKam = kam === "all" || String(opportunity.kam || "").toLowerCase().includes(kam.toLowerCase());
      const matchGroup = technicalSalesGroup === "all" || String(opportunity.technicalSalesGroup || "").toLowerCase().includes(technicalSalesGroup.toLowerCase());
      const resultValue = isWin(opportunity.businessStages, opportunity.status) ? "win" : isLoss(opportunity.businessStages, opportunity.status) ? "loss" : "open";
      const matchResult = result === "all" || resultValue === result;
      return matchProduct && matchEcosystem && matchUtility && matchCountry && matchKam && matchGroup && matchResult;
    });
  },
  [filterState, isWin, isLoss],
);
```

**Metrics computation pattern** (lines 219-270): Division-by-zero guards on all rates:
```typescript
const computeMetrics = useMemo(
  () => (opps: Opportunity[]) => {
    const total = opps.length;
    const open = opps.filter((o) => isOpen(o.businessStages, o.status)).length;
    const closed = opps.filter((o) => !isOpen(o.businessStages, o.status)).length;
    const wins = opps.filter((o) => isWin(o.businessStages, o.status)).length;
    const losses = opps.filter((o) => isLoss(o.businessStages, o.status)).length;
    const winRate = closed > 0 ? (wins / closed) * 100 : 0;
    const openQty = opps.filter((o) => isOpen(o.businessStages, o.status)).reduce((sum, o) => sum + parseQty(o.quantity), 0);
    const wonQty = opps.filter((o) => isWin(o.businessStages, o.status)).reduce((sum, o) => sum + parseQty(o.quantity), 0);
    const coverage = new Set(opps.map((o) => String(o.utility || "Unknown").trim()).filter(Boolean)).size;
    const countries = new Set(opps.map((o) => String(o.country || "Unknown").trim()).filter(Boolean)).size;
    const homologated = opps.filter((o) => o.homologated).length;
    const homologationRate = total > 0 ? (homologated / total) * 100 : 0;
    const avgProgress = total > 0 ? clampProgress(opps.reduce((sum, o) => sum + clampProgress(o.progress || 0), 0) / total) : 0;
    return { total, open, closed, wins, losses, winRate, openQty, wonQty, coverage, countries, homologationRate, avgProgress };
  },
  [],
);
```

**Progress clamp pattern** (line 135): Clamp to 0-100:
```typescript
const clampProgress = (value: number) => Math.max(0, Math.min(100, value));
```

**Team users subscription** (lines 541-564): `onSnapshot` on `collection(db, "users")` with `ReportTeamMember` mapping:
```typescript
useEffect(() => {
  const unsubscribe = onSnapshot(collection(db, "users"), (snapshot) => {
    const users = snapshot.docs.map((item) => {
      const value = item.data() as {
        displayName?: string; name?: string; email?: string;
        photoURL?: string; photoUrl?: string; technicalSalesGroup?: string;
      };
      return {
        id: item.id,
        name: value.displayName || value.name || "Usuário",
        email: value.email || "Sem e-mail",
        photoURL: value.photoURL || value.photoUrl || undefined,
        technicalSalesGroup: value.technicalSalesGroup,
      };
    });
    users.sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
    setTeamUsers(users);
  });
  return unsubscribe;
}, []);
```

**Filter setters** (lines 415-430):
```typescript
const setFilter = (key: string, value: string) => {
  setFilterState((prev) => ({ ...prev, [key]: value }));
};

const resetFilters = () => {
  setFilterState({
    year: "2026", product: "all", ecosystem: "all", utility: "all",
    country: "all", kam: "all", technicalSalesGroup: "all", result: "all",
  });
};
```

**Return shape** (lines 566-612): All data, filtered data, metrics, datasets, tables, classification helpers, lifecycle, CRUD, lang.

---

### `apps/web/src/utils/opportunityClassification.ts` (utility, transform)

**Analog:** itself — existing 64-line utility. Also tested in `useAMIReport.test.ts`.

**Classification functions** (lines 10-54): Case-insensitive, trimmed substring match on `businessStages` and `status`:
```typescript
export type OpportunityResult = "win" | "loss" | "open";

export const normalizeOpportunityText = (value?: string | null): string =>
  String(value || "").trim().toLowerCase();

export const isOpportunityWin = (stage?: string | null, status?: string | null): boolean => {
  const normalizedStage = normalizeOpportunityText(stage);
  const normalizedStatus = normalizeOpportunityText(status);
  return ["post sales", "pós-venda", "pós venda", "won", "ganho", "bom", "good"].some(
    (value) => normalizedStage.includes(value) || normalizedStatus.includes(value),
  );
};

export const isOpportunityLoss = (stage?: string | null, status?: string | null): boolean => {
  const normalizedStage = normalizeOpportunityText(stage);
  const normalizedStatus = normalizeOpportunityText(status);
  return ["archived", "arquivo", "lost", "perdido", "cancel", "ruim", "bad"].some(
    (value) => normalizedStage.includes(value) || normalizedStatus.includes(value),
  );
};

export const isOpportunityOpen = (stage?: string | null, status?: string | null): boolean =>
  !isOpportunityWin(stage, status) && !isOpportunityLoss(stage, status);
```

**Wrapper functions in `useAMIReport.ts`** (lines 119-126):
```typescript
const isWin = (stage?: string, status?: string) => isOpportunityWin(stage, status);
const isLoss = (stage?: string, status?: string) => isOpportunityLoss(stage, status);
const isOpen = (stage?: string, status?: string) => isOpportunityOpen(stage, status);
```

---

### `apps/web/src/components/Report/AMIBIDashboard.test.ts` (test, request-response) — NEW FILE

**Analog:** `apps/web/src/hooks/useAMIReport.test.ts` (234-line vitest test file).

**Test pattern** (from `useAMIReport.test.ts` lines 1-87): vitest `describe`/`it`/`expect`, testing partition, classification, null/undefined handling:
```typescript
import { describe, it, expect } from 'vitest';

function belongsToYear(opportunity: { yearStart?: number | null }, ano: number): boolean {
  const yearStart = opportunity.yearStart;
  if (yearStart == null) return false;
  return Number(yearStart) === ano;
}

const normalizeString = (str?: string) => String(str || '').trim().toLowerCase();

const isWin = (stage?: string, status?: string) => {
  const s = normalizeString(stage);
  const st = normalizeString(status);
  return ['post sales', 'pós-venda', 'pós venda', 'won', 'ganho', 'bom', 'good'].some(
    (v) => s.includes(v) || st.includes(v)
  );
};

describe('Year partition (yearStart == ano)', () => {
  it('includes yearStart=2026 in 2026 dataset', () => {
    expect(belongsToYear({ yearStart: 2026 }, 2026)).toBe(true);
  });
  it('excludes yearStart=2025 from 2026 dataset', () => {
    expect(belongsToYear({ yearStart: 2025 }, 2026)).toBe(false);
  });
  it('handles null yearStart without throwing', () => {
    expect(belongsToYear({ yearStart: null }, 2026)).toBe(false);
  });
});

describe('isWin classification', () => {
  it('returns true for stage containing "won"', () => {
    expect(isWin('Won', 'closed')).toBe(true);
  });
  it('does not throw on null/undefined inputs', () => {
    expect(isWin(null as unknown as string, undefined)).toBe(false);
    expect(isWin(undefined, null as unknown as string)).toBe(false);
  });
});

describe('isLoss classification', () => {
  it('returns true for stage containing "lost"', () => {
    expect(isLoss('Lost', 'closed')).toBe(true);
  });
  it('returns false for non-loss stage/status', () => {
    expect(isLoss('Ganho', 'won')).toBe(false);
  });
});

describe('isOpen classification', () => {
  it('returns true when neither win nor loss', () => {
    expect(isOpen('Prospecção', 'open')).toBe(true);
  });
  it('returns false for winning opportunity', () => {
    expect(isOpen('Ganho', 'won')).toBe(false);
  });
  it('does not throw on null/undefined inputs', () => {
    expect(isOpen(null as unknown as string, null as unknown as string)).toBe(true);
    expect(isOpen(undefined, undefined)).toBe(true);
  });
});
```

**Filter test pattern** (from `useAMIReport.test.ts` lines 148-233): Case-insensitive substring, "all" returns all, combined filters AND-ed:
```typescript
describe('Six D-09 filters (case-insensitive substring)', () => {
  const opportunities = [
    { id: '1', product: 'Solar PV', ecosystem: 'Energia Renovável', utility: 'UtilA Oeste', country: 'Brasil', kam: 'João Silva', technicalSalesGroup: 'Grupo 1 Técnico' },
    { id: '2', product: 'Eólica', ecosystem: 'Energia Convencional', utility: 'UtilB Leste', country: 'Brasil', kam: 'Maria Santos', technicalSalesGroup: 'Grupo 2 Técnico' },
    { id: '3', product: 'Hídrica', ecosystem: 'Água', utility: 'UtilC Sul', country: 'Argentina', kam: 'Pedro Oliveira', technicalSalesGroup: 'Grupo 1 Técnico' },
    { id: '4', product: '', ecosystem: '', utility: '', country: '', kam: '', technicalSalesGroup: '' },
    { id: '5', product: null, ecosystem: null, utility: null, country: null, kam: null, technicalSalesGroup: null },
  ];

  const matchesFilter = (opp: { [key: string]: string | null | undefined }, key: string, value: string): boolean => {
    if (value === 'all' || value === '') return true;
    const fieldValue = String(opp[key] || '').trim().toLowerCase();
    return fieldValue.includes(value.toLowerCase());
  };

  const applyFilters = (opps: typeof opportunities, filters: Record<string, string>) => {
    return opps.filter((opp) => {
      return Object.entries(filters).every(([key, value]) => matchesFilter(opp, key, value));
    });
  };

  it('product filter matches case-insensitive substring', () => {
    const result = applyFilters(opportunities, { product: 'Solar' });
    expect(result).toHaveLength(1);
    expect(result[0]?.id).toBe('1');
  });

  it('filter value "all" returns all opportunities', () => {
    const result = applyFilters(opportunities, { product: 'all', ecosystem: 'all', utility: 'all', country: 'all', kam: 'all', technicalSalesGroup: 'all' });
    expect(result).toHaveLength(5);
  });

  it('null field values do not crash filter', () => {
    const result = applyFilters(opportunities, { product: 'Solar' });
    expect(result).toHaveLength(1);
  });

  it('no SCP filter option anywhere', () => {
    const filterKeys = ['product', 'ecosystem', 'utility', 'country', 'kam', 'technicalSalesGroup'];
    expect(filterKeys).not.toContain('scp');
    expect(filterKeys).not.toContain('SCP');
  });
});
```

---

### Supporting patterns used across multiple files

#### shadcn/ui `cn()` utility
**Source:** `apps/web/src/lib/utils.ts:1-6`
```typescript
import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
```

#### shadcn/ui ChartContainer (recharts wrapper with theme support)
**Source:** `apps/web/src/components/ui/chart.tsx:42-82`
```typescript
function ChartContainer({
  id, className, children, config,
  initialDimension = INITIAL_DIMENSION,
  ...props
}: React.ComponentProps<"div"> & {
  config: ChartConfig
  children: React.ComponentProps<typeof RechartsPrimitive.ResponsiveContainer>["children"]
  initialDimension?: { width: number; height: number }
}) {
  const uniqueId = React.useId()
  const chartId = `chart-${id ?? uniqueId.replace(/:/g, "")}`
  return (
    <ChartContext.Provider value={{ config }}>
      <div
        data-slot="chart"
        data-chart={chartId}
        className={cn(
          "flex aspect-video justify-center text-xs [&_.recharts-cartesian-axis-tick_text]:fill-muted-foreground ...",
          className
        )}
        {...props}
      >
        <ChartStyle id={chartId} config={config} />
        <RechartsPrimitive.ResponsiveContainer initialDimension={initialDimension}>
          {children}
        </RechartsPrimitive.ResponsiveContainer>
      </div>
    </ChartContext.Provider>
  )
}
```

#### shadcn/ui MetricCard (reusable metric card)
**Source:** `apps/web/src/components/ui/metric-card.tsx:16-77`
```typescript
export interface MetricCardProps {
  title: string;
  value: string | number;
  change?: string | number;
  trend?: "up" | "down" | "neutral";
  period?: string;
  icon?: React.ReactNode;
  subtitle?: string;
  className?: string;
}

export const MetricCard: React.FC<MetricCardProps> = ({
  title, value, change, trend, period = "vs mês anterior", icon, subtitle, className,
}) => {
  return (
    <div className={cn(
      "group relative flex flex-col justify-between p-5 rounded-2xl bg-[var(--card)] border border-[var(--border)] shadow-[var(--shadow-subtle)] hover:border-[var(--primary)]/40 hover:shadow-[var(--shadow-card)] transition-all duration-300",
      className
    )}>
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--muted-foreground)]">{title}</p>
          {subtitle && <p className="text-xs text-[var(--muted-foreground)] mt-0.5">{subtitle}</p>}
        </div>
        {icon && (
          <div className="flex items-center justify-center w-9 h-9 rounded-xl bg-[var(--muted)] text-[var(--foreground)] group-hover:bg-[var(--primary)]/10 group-hover:text-[var(--primary)] transition-colors">
            {icon}
          </div>
        )}
      </div>
      <div className="mt-4 flex items-baseline justify-between">
        <span className="text-2xl font-bold tracking-tight text-[var(--foreground)]">{value}</span>
        {change !== undefined && (
          <div className={cn("flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full",
            trend === "up" && "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400",
            trend === "down" && "bg-rose-500/10 text-rose-600 dark:text-rose-400",
            (!trend || trend === "neutral") && "bg-zinc-500/10 text-zinc-500 dark:text-zinc-400")}>
            {trend === "up" && <TrendingUp className="w-3 h-3" />}
            {trend === "down" && <TrendingDown className="w-3 h-3" />}
            {trend === "neutral" && <Minus className="w-3 h-3" />}
            <span>{change}</span>
          </div>
        )}
      </div>
      {period && <p className="text-[11px] font-medium text-[var(--muted-foreground)] mt-2">{period}</p>}
    </div>
  );
};
```

#### shadcn/ui DashboardWidget + WidgetHeader
**Source:** `apps/web/src/components/ui/dashboard-widget.tsx:14-56`
```typescript
export const WidgetHeader: React.FC<{
  title: string; subtitle?: string; icon?: React.ReactNode;
  actions?: React.ReactNode; className?: string;
}> = ({ title, subtitle, icon, actions, className }) => (
  <div className={cn("flex items-center justify-between px-5 py-4 border-b border-[var(--border)]", className)}>
    <div className="flex items-center gap-3">
      {icon && (
        <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-[var(--muted)] text-[var(--primary)] font-medium">
          {icon}
        </div>
      )}
      <div>
        <h3 className="text-sm font-semibold text-[var(--foreground)] tracking-tight">{title}</h3>
        {subtitle && <p className="text-xs text-[var(--muted-foreground)]">{subtitle}</p>}
      </div>
    </div>
    {actions && <div className="flex items-center gap-2">{actions}</div>}
  </div>
);

export const DashboardWidget: React.FC<DashboardWidgetProps> = ({
  title, subtitle, icon, actions, children, className, contentClassName,
}) => {
  return (
    <div className={cn(
      "flex flex-col rounded-2xl bg-[var(--card)] border border-[var(--border)] shadow-[var(--shadow-subtle)] overflow-hidden transition-all duration-200",
      className
    )}>
      <WidgetHeader title={title} subtitle={subtitle} icon={icon} actions={actions} />
      <div className={cn("p-5 flex-1", contentClassName)}>{children}</div>
    </div>
  );
};
```

#### Auth pattern (Firebase Auth + ownerId scoping)
**Source:** `apps/web/src/contexts/AuthContext.tsx:1-129` and `apps/web/src/hooks/useAMIReport.ts:36, 70-81`
```typescript
// AuthContext provides:
const { isAdmin, userGroup, user } = useAuth();
// isAdmin = user?.isAdmin === true || user?.role === "ADMIN"
// userGroup = user?.technicalSalesGroup

// PrivateRoute guards route (apps/web/src/components/PrivateRoute.tsx:98):
return user ? <Outlet /> : <Navigate to="/login" replace />;

// ownerId scoping in useAMIReport.ts:
if (isAdmin && user) {
  q = query(collection(db, "opportunities"));
} else if (user) {
  q = query(collection(db, "opportunities"), where("ownerId", "==", user.uid));
}
```

#### Design tokens (CSS variables)
**Source:** `tailwind.config.js` — `--chart-1` through `--chart-5`, `--background`, `--border`, `--card`, `--muted`, `--muted-foreground`, `--foreground`, `--primary`, `--destructive`, `--shadow-subtle`.

Used throughout:
- Charts: `fill="var(--chart-1)"` through `var(--chart-5)`, `stroke="var(--border)"`
- Tooltips: `background: "var(--card)"`, `border: "1px solid var(--border)"`, `color: "var(--foreground)"`
- Metric card tones: `text-[var(--primary)] bg-[var(--primary)]/10`, `text-[var(--destructive)] bg-[var(--destructive)]/10`, etc.

---

## Shared Patterns

### Authentication
**Source:** `apps/web/src/contexts/AuthContext.tsx` (lines 8-24, 102-103) + `apps/web/src/hooks/useAMIReport.ts` (lines 36, 70-81)
**Apply to:** All pages that load data (`AMIWinLossReport.tsx` via `useAMIReport.ts`)
\`\`\`typescript
const { isAdmin, userGroup, user } = useAuth();
// isAdmin gates full access; non-admin gets ownerId-scoped query
if (isAdmin && user) {
  q = query(collection(db, "opportunities"));
} else if (user) {
  q = query(collection(db, "opportunities"), where("ownerId", "==", user.uid));
}
\`\`\`

### Error Handling
**Source:** `apps/web/src/hooks/useAMIReport.ts` (lines 42-43, 93-97)
**Apply to:** All data-loading hooks and pages
\`\`\`typescript
const [error, setError] = useState<string | null>(null);
// in onSnapshot error callback:
setError(err.message);
addToast("Erro ao carregar oportunidades.", "error");
// Page renders ErrorState when error is truthy
\`\`\`

### Loading State
**Source:** `apps/web/src/pages/AMIWinLossReport.tsx` (lines 42, 56-68)
**Apply to:** All pages using `useAMIReport()`
\`\`\`typescript
const [loading, setLoading] = useState(true);
// Page renders PageTransition + Loader2 spinner while loading
if (loading) {
  return (
    <PageTransition>
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--card)] px-8 py-10 shadow-[var(--shadow-subtle)]">
          <Loader2 className="size-6 animate-spin text-[var(--primary)]" />
          <p className="text-sm font-medium text-[var(--foreground)]">Carregando...</p>
        </div>
      </PageTransition>
    );
  );
}
\`\`\`

### Empty State
**Source:** `apps/web/src/pages/AMIWinLossReport.tsx` (lines 84-96)
**Apply to:** All report pages
\`\`\`typescript
if (filtered2026.length === 0) {
  return (
    <PageTransition>
      <div className="flex min-h-[60vh] items-center justify-center">
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--card)] px-8 py-10 shadow-[var(--shadow-subtle)] text-center">
          <ShieldCheck className="size-6 text-[var(--muted-foreground)]" />
          <p className="text-sm font-medium text-[var(--foreground)]">Nenhuma oportunidade para 2026</p>
          <p className="text-xs text-[var(--muted-foreground)]">Ajuste os filtros...</p>
        </div>
      </PageTransition>
    );
  );
}
\`\`\`

### Validation
**Source:** `apps/web/src/hooks/useAMIReport.ts` (lines 129-135, 232, 246, 253)
**Apply to:** All metric computations
\`\`\`typescript
const parseQty = (value: unknown) => {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
};
const clampProgress = (value: number) => Math.max(0, Math.min(100, value));
// Division-by-zero guards:
const winRate = closed > 0 ? (wins / closed) * 100 : 0;
const homologationRate = total > 0 ? (homologated / total) * 100 : 0;
const avgProgress = total > 0 ? clampProgress(...) : 0;
\`\`\`

### Chart Pattern (recharts with design tokens)
**Source:** `apps/web/src/components/Report/AMIBIDashboard.tsx` (lines 112-173)
**Apply to:** All dashboard charts
\`\`\`typescript
<ResponsiveContainer width="100%" height="100%">
  <BarChart data={data} layout="vertical" margin={{ top: 8, right: 48, bottom: 8, left: 8 }}>
    <CartesianGrid stroke="var(--border)" horizontal={false} strokeDasharray="3 3" />
    <XAxis type="number" allowDecimals={false} tick={{ fill: "var(--muted-foreground)", fontSize: 11 }} />
    <YAxis type="category" dataKey="name" width={150} tick={{ fill: "var(--foreground)", fontSize: 11 }} />
    <Tooltip contentStyle={{ background: "var(--card)", border: "1px solid var(--border)", borderRadius: 12, color: "var(--foreground)" }} />
    <Bar dataKey="value" fill="var(--primary)" radius={[0, 6, 6, 0]} isAnimationActive={false} />
  </BarChart>
</ResponsiveContainer>
\`\`\`

### Filter Pattern (shadcn/ui Select + chips)
**Source:** `apps/web/src/components/Report/ReportFilters.tsx` (lines 49-109)
**Apply to:** All filter UIs
\`\`\`typescript
<Select value={value} onValueChange={(v) => onFilterChange(key, v ?? "")}>
  <SelectTrigger className="w-full bg-[var(--background)]">
    <SelectValue placeholder={label} />
  </SelectTrigger>
  <SelectContent>
    <SelectItem value="all">Todos</SelectItem>
    {options.map((o) => (
      <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
    ))}
  </SelectContent>
</Select>
\`\`\`

### Classification Pattern (Win/Loss/Open)
**Source:** `apps/web/src/utils/opportunityClassification.ts` (lines 10-54)
**Apply to:** All outcome segmentation
\`\`\`typescript
import { isOpportunityWin, isOpportunityLoss, isOpportunityOpen } from "../utils/opportunityClassification";
// Case-insensitive substring match on businessStages + status
const result = isOpportunityWin(stage, status) ? "win" : isOpportunityLoss(stage, status) ? "loss" : "open";
\`\`\`

---

## No Analog Found

| File | Role | Data Flow | Reason |
|------|------|-----------|--------|
| `apps/web/src/components/Report/AMIBIDashboard.test.ts` (new) | test | request-response | No existing dashboard component test; closest analog is `useAMIReport.test.ts` for hook logic only |

All other files (AMIBIDashboard.tsx, ReportPDF.tsx, ReportControls.tsx, ReportFilters.tsx, useAMIReport.ts, opportunityClassification.ts, types.ts) already exist in the codebase and serve as their own analogs.

---

## Metadata

**Analog search scope:** `apps/web/src/pages/`, `apps/web/src/components/Report/`, `apps/web/src/components/ui/`, `apps/web/src/hooks/`, `apps/web/src/utils/`, `apps/web/src/contexts/`, `apps/web/src/types.ts`, `apps/web/src/routes/index.tsx`

**Files scanned:** 15 (including all Report components, UI primitives, hooks, utils, contexts, routes)

**Git tracking note:** All analog paths referenced are source files in `apps/web/src/`. Two files (`AMIBIDashboard.tsx`, `opportunityClassification.ts`) exist on disk and were verified as read but are currently untracked in git (not gitignored — uncommitted source). All other analogs are git-tracked. No `.gsd/capabilities/` mirror paths are referenced.

**Pattern extraction date:** 2026-12-10

**Key recommendations for Phase 20:**

1. **Wire `AMIBIDashboard` into `AMIWinLossReport.tsx`** — Replace `<ReportPDF ... />` with `<AMIBIDashboard ... />` passing `opportunities`, `teamUsers`, `teamTitle`, `isWin`, `isLoss`, `isOpen`, `filterState`, `setFilter`, `resetFilters`, `filtered2025`. Keep `ReportPDF` as a print/export fallback button.

2. **Reuse `useAMIReport.ts` unchanged** — It already provides `onSnapshot` data loading, year partition (`data2026`/`data2025`), Win/Loss/Open classification, 6-dimension filters, metrics, chart datasets, derived tables, CRUD, and team users subscription.

3. **Reuse `opportunityClassification.ts` unchanged** — `isWin`/`isLoss`/`isOpen` substring logic is already centralized and tested.

4. **Keep route `/AMIWinLossReport` unchanged** — Already lazy-loaded in `routes/index.tsx:19, 68` behind `PrivateRoute`.

5. **Use existing design tokens** — `var(--chart-1)` through `var(--chart-5)`, `var(--border)`, `var(--card)`, `var(--muted-foreground)`, `var(--foreground)`, `var(--primary)`, `var(--destructive)` for all charts and UI.

6. **No new packages needed** — `recharts` ^3.8.0, `chart.js` ^4.5.1, `firebase` ^12.7.0, `date-fns` ^4.4.0 all already in `package.json`.

7. **Add dashboard tests** — Create `AMIBIDashboard.test.ts` following the `useAMIReport.test.ts` vitest pattern for group structure, metric cards, chart data, and filter application.

8. **Follow AGENTS.md rules** — Explicit TypeScript types, no `any` without justification, reusable shadcn/ui components, no new dependencies, preserve existing features (A4 print as fallback).