import React from 'react';
import { Award, BarChart3, Briefcase, Globe2, Map as MapIcon, ShieldCheck, Target, Trophy } from 'lucide-react';
import { Opportunity, MonthlySnapshot } from '../../types';
import { podsMembers, regulations, staticKeyObjectives, staticKeyResults } from '../../data/reportData';
import { PDFPage, PDFSectionHeader, PDFKpi } from './pdf/PDFPrimitives';
import { PDFDataTable, StatusPill } from './pdf/PDFDataTable';
import { PDFBar, PDFDonut, PDFLine, PDFLegend } from './pdf/PDFCharts';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../ui/table';

interface ReportPDFProps {
  reportRef: React.RefObject<HTMLDivElement | null>;
  selectedSnapshotId: string;
  snapshots: MonthlySnapshot[];
  businessStageData: any[];
  ecosystemData: any[];
  stackedChartData: any[];
  allUtilities: string[];
  utilitiesCountData: any[];
  winLossChunks: any[];
  winLossOnlyTotal: any[];
  groupStatsData: any[];
  openChunks: any[];
  colors: string[];
  stackColors: string[];
  winLossColors: { Win: string; Loss: string; Open: string };
  isWin: (stage?: string, status?: string) => boolean;
  reportMetrics?: { total: number; open: number; wins: number; losses: number; winRate: number; openQty: number; wonQty: number; coverage: number; countries: number; closed: number };
  priorityData?: Array<{ name: string; value: number }>;
  countryData?: Array<{ name: string; value: number }>;
  evolutionData?: any[];
  topOpenOpportunities?: Opportunity[];
  recentClosedOpportunities?: Opportunity[];
}

const fmt = (n: number) => Number(n || 0).toLocaleString('pt-BR');
const short = (v: unknown, n = 34) => { const s = String(v || '-').trim(); return s.length > n ? `${s.slice(0, n - 1)}…` : s; };

export const ReportPDF: React.FC<ReportPDFProps> = ({
  reportRef, selectedSnapshotId, snapshots, businessStageData, ecosystemData, utilitiesCountData,
  winLossOnlyTotal, groupStatsData, openChunks, colors, winLossColors, isWin,
  reportMetrics, priorityData = [], countryData = [], evolutionData = [], topOpenOpportunities = [], recentClosedOpportunities = [],
}) => {
  const selectedSnap = snapshots.find((s) => s.id === selectedSnapshotId);
  const dateLabel = selectedSnap ? `${String(selectedSnap.month).padStart(2, '0')}.${selectedSnap.year}` : new Date().toLocaleDateString('pt-BR', { month: '2-digit', year: 'numeric' }).replace('/', '.');
  const palette = ['var(--chart-1)', 'var(--chart-2)', 'var(--chart-3)', 'var(--chart-4)', 'var(--chart-5)', 'var(--muted-foreground)'];

  return (
    <div ref={reportRef} className="bg-transparent">
      <PDFPage className="!p-0 overflow-hidden bg-[var(--foreground)] text-[var(--background)] border-none">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(255,255,255,0.14),transparent_42%),radial-gradient(circle_at_bottom_left,rgba(255,255,255,0.08),transparent_35%)]" />
        <div className="relative z-10 flex flex-col h-full p-[18mm]">
          <div className="flex items-start justify-between">
            <div className="space-y-3">
              <div className="inline-flex items-center gap-2 rounded-full border border-[var(--background)]/15 bg-[var(--background)]/5 px-3 py-1 text-[9px] font-semibold tracking-[0.2em] uppercase text-[var(--background)]/70">
                <span className="size-1.5 rounded-full bg-[var(--chart-3)]" /> Live report
              </div>
              <img src="/Logo-Hexing.png" alt="Hexing" className="h-9 w-auto brightness-0 invert opacity-90" />
            </div>
            <div className="text-right">
              <p className="text-[10px] font-semibold tracking-[0.22em] uppercase text-[var(--background)]/45 m-0">Period</p>
              <p className="text-5xl font-semibold tracking-tight m-0 mt-1">{dateLabel}</p>
            </div>
          </div>

          <div className="mt-auto max-w-[140mm]">
            <p className="text-[11px] font-semibold tracking-[0.28em] uppercase text-[var(--background)]/45 m-0">AMI Solutions</p>
            <h1 className="text-[64px] leading-[0.92] font-semibold tracking-tight m-0 mt-4">Technical<br />Performance<br />Report.</h1>
            <p className="text-[13px] leading-relaxed text-[var(--background)]/62 m-0 mt-6 max-w-[110mm]">
              Executive view of pipeline, conversion, geographic distribution, and strategic priorities based on real opportunity data.
            </p>
          </div>

          <div className="mt-12 grid grid-cols-4 gap-3">
            {[
              { label: 'Opportunities', value: fmt(reportMetrics?.total || 0) },
              { label: 'Open pipeline', value: fmt(reportMetrics?.open || 0) },
              { label: 'Win rate', value: `${(reportMetrics?.winRate || 0).toFixed(1)}%` },
              { label: 'Open units', value: fmt(reportMetrics?.openQty || 0) },
            ].map((k) => (
              <div key={k.label} className="rounded-2xl border border-[var(--background)]/10 bg-[var(--background)]/5 p-4 backdrop-blur-sm">
                <p className="text-[9px] font-semibold tracking-[0.16em] uppercase text-[var(--background)]/45 m-0">{k.label}</p>
                <p className="text-2xl font-semibold tracking-tight m-0 mt-2">{k.value}</p>
              </div>
            ))}
          </div>
        </div>
      </PDFPage>
      <PDFPage>
        <PDFSectionHeader index="01" title="Executive Summary" subtitle="Real-time KPIs from opportunity records" icon={BarChart3} />
        <div className="grid grid-cols-4 gap-3 mb-6">
          <PDFKpi label="Total opportunities" value={fmt(reportMetrics?.total || 0)} hint={`${fmt(reportMetrics?.coverage || 0)} utilities`} />
          <PDFKpi label="Open pipeline" value={fmt(reportMetrics?.open || 0)} hint={`${fmt(reportMetrics?.openQty || 0)} units`} />
          <PDFKpi label="Wins" value={fmt(reportMetrics?.wins || 0)} hint={`${fmt(reportMetrics?.wonQty || 0)} units won`} />
          <PDFKpi label="Losses" value={fmt(reportMetrics?.losses || 0)} hint={`${fmt(reportMetrics?.closed || 0)} closed`} />
        </div>
        <div className="grid grid-cols-12 gap-4 flex-1 min-h-0">
          <div className="col-span-7 rounded-2xl border border-[var(--border)] bg-[var(--muted)]/20 p-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--muted-foreground)] m-0">Pipeline trend</p>
                <p className="text-sm font-semibold text-[var(--foreground)] m-0 mt-1">Evolution by snapshot</p>
              </div>
              <PDFLegend items={[{ label: 'Open', color: winLossColors.Open }, { label: 'Win', color: winLossColors.Win }, { label: 'Loss', color: winLossColors.Loss }]} />
            </div>
            {evolutionData.length ? <PDFLine data={evolutionData} lines={[{ key: 'Open', color: winLossColors.Open }, { key: 'Win', color: winLossColors.Win }, { key: 'Loss', color: winLossColors.Loss }]} height={250} /> : <div className="h-[250px] flex items-center justify-center text-[11px] text-[var(--muted-foreground)] border border-dashed border-[var(--border)] rounded-xl">No snapshots available yet.</div>}
          </div>
          <div className="col-span-5 rounded-2xl border border-[var(--border)] bg-[var(--muted)]/20 p-5 flex flex-col">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--muted-foreground)] m-0">Win / Loss split</p>
            <p className="text-sm font-semibold text-[var(--foreground)] m-0 mt-1 mb-2">Closed opportunities</p>
            <div className="flex-1 flex items-center justify-center"><PDFDonut data={winLossOnlyTotal} colors={[winLossColors.Win, winLossColors.Loss]} height={190} inner={58} outer={78} /></div>
            <div className="space-y-2 mt-2">
              {winLossOnlyTotal.map((i: any) => {
                const total = (winLossOnlyTotal[0]?.value || 0) + (winLossOnlyTotal[1]?.value || 0) || 1;
                const pct = Math.round((i.value / total) * 100);
                const c = i.name === 'Win' ? winLossColors.Win : winLossColors.Loss;
                return <div key={i.name} className="flex items-center justify-between text-[11px]"><div className="flex items-center gap-2"><span className="size-2 rounded-full" style={{ backgroundColor: c }} /><span className="text-[var(--muted-foreground)]">{i.name}</span></div><span className="font-semibold tabular-nums">{i.value} <span className="text-[var(--muted-foreground)] font-medium">{pct}%</span></span></div>;
              })}
            </div>
          </div>
        </div>
      </PDFPage>
      <PDFPage>
        <PDFSectionHeader index="02" title="Pipeline Distribution" subtitle="Where active opportunities are concentrated" icon={Target} />
        <div className="grid grid-cols-2 gap-4 mb-4">
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--muted)]/20 p-5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--muted-foreground)] m-0 mb-3">Business stages</p>
            <PDFBar data={businessStageData.slice(0, 6)} layout="vertical" color="var(--chart-1)" height={230} />
          </div>
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--muted)]/20 p-5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--muted-foreground)] m-0 mb-3">Top utilities</p>
            <PDFBar data={utilitiesCountData.slice(0, 6)} color="var(--chart-4)" height={230} />
          </div>
        </div>
        <div className="grid grid-cols-3 gap-4 flex-1 min-h-0">
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--muted)]/20 p-5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--muted-foreground)] m-0 mb-3">Priority mix</p>
            <div className="space-y-3">
              {priorityData.map((p, i) => { const total = priorityData.reduce((s, x) => s + x.value, 0) || 1; const pct = Math.round((p.value / total) * 100); return (
                <div key={p.name}><div className="flex justify-between text-[10px] mb-1"><span className="text-[var(--muted-foreground)]">{p.name}</span><span className="font-semibold tabular-nums">{p.value} <span className="text-[var(--muted-foreground)] font-normal">{pct}%</span></span></div><div className="h-1.5 rounded-full bg-[var(--muted)]"><div className="h-1.5 rounded-full" style={{ width: `${pct}%`, backgroundColor: palette[i % palette.length] }} /></div></div>
              ); })}
              {!priorityData.length && <p className="text-[11px] text-[var(--muted-foreground)]">No priority data.</p>}
            </div>
          </div>
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--muted)]/20 p-5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--muted-foreground)] m-0 mb-1">Ecosystem</p>
            <div className="flex items-center justify-center"><PDFDonut data={ecosystemData.slice(0, 6)} colors={palette} height={180} inner={48} outer={68} /></div>
            <div className="space-y-1.5">{ecosystemData.slice(0, 4).map((e: any, i: number) => <div key={e.name} className="flex items-center gap-2 text-[10px]"><span className="size-2 rounded-full" style={{ backgroundColor: palette[i % palette.length] }} /><span className="flex-1 truncate text-[var(--muted-foreground)]">{e.name}</span><span className="font-semibold tabular-nums">{e.value}</span></div>)}</div>
          </div>
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--muted)]/20 p-5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--muted-foreground)] m-0 mb-3">Top countries</p>
            <PDFBar data={countryData.slice(0, 6)} layout="vertical" color="var(--chart-2)" height={230} />
          </div>
        </div>
      </PDFPage>
      <PDFPage>
        <PDFSectionHeader index="03" title="Active Pipeline" subtitle="Highest-impact open opportunities for executive follow-up" icon={Briefcase} />
        <PDFDataTable
          compact
          rows={topOpenOpportunities.length ? topOpenOpportunities : openChunks.flatMap((c: any) => c.items).slice(0, 12)}
          rowKey={(r: any, i: number) => r.id || String(i)}
          empty="No open opportunities."
          columns={[
            { key: 'utility', header: 'Utility', className: 'font-medium w-[18%]', cell: (r: any) => short(r.utility, 22) },
            { key: 'desc', header: 'Opportunity', className: 'w-[30%]', cell: (r: any) => <div><div className="font-medium text-[var(--foreground)]">{short(r.description, 42)}</div><div className="text-[9px] text-[var(--muted-foreground)] mt-0.5">{short(r.technicalSalesGroup || r.ecosystem, 28)}</div></div> },
            { key: 'stage', header: 'Stage', className: 'w-[18%]', cell: (r: any) => <span className="text-[10px] text-[var(--muted-foreground)]">{short(r.businessStages, 24)}</span> },
            { key: 'prio', header: 'Priority', className: 'w-[12%]', cell: (r: any) => <span className="text-[10px] font-medium">{r.priority || '-'}</span> },
            { key: 'qty', header: 'Qty', className: 'text-right w-[10%]', cell: (r: any) => <span className="tabular-nums font-semibold">{fmt(Number(r.quantity || 0))}</span> },
            { key: 'country', header: 'Country', className: 'text-right w-[12%]', cell: (r: any) => <span className="text-[10px] text-[var(--muted-foreground)]">{short(r.country, 12)}</span> },
          ]}
        />
        <div className="mt-4 grid grid-cols-3 gap-3">
          <PDFKpi label="Open opportunities" value={fmt(reportMetrics?.open || 0)} />
          <PDFKpi label="Open units" value={fmt(reportMetrics?.openQty || 0)} />
          <PDFKpi label="Countries" value={fmt(reportMetrics?.countries || 0)} />
        </div>
      </PDFPage>
      <PDFPage>
        <PDFSectionHeader index="04" title="Closed Deals & Group Performance" subtitle="Recent outcomes and cluster-level conversion" icon={Trophy} />
        <div className="grid grid-cols-12 gap-4 flex-1 min-h-0">
          <div className="col-span-7 flex flex-col min-h-0">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--muted-foreground)] m-0 mb-3">Recent closed opportunities</p>
            <PDFDataTable
              compact
              rows={recentClosedOpportunities.slice(0, 9)}
              rowKey={(r: any, i: number) => r.id || String(i)}
              empty="No closed opportunities."
              columns={[
                { key: 'utility', header: 'Utility', className: 'font-medium w-[24%]', cell: (r: any) => short(r.utility, 20) },
                { key: 'desc', header: 'Opportunity', className: 'w-[38%]', cell: (r: any) => short(r.description, 38) },
                { key: 'result', header: 'Result', className: 'w-[14%]', cell: (r: any) => <StatusPill win={isWin(r.businessStages, r.status)} label={isWin(r.businessStages, r.status) ? 'Win' : 'Loss'} /> },
                { key: 'qty', header: 'Qty', className: 'text-right w-[12%]', cell: (r: any) => <span className="tabular-nums">{fmt(Number(r.quantity || 0))}</span> },
                { key: 'year', header: 'Year', className: 'text-right w-[12%]', cell: (r: any) => <span className="text-[var(--muted-foreground)]">{r.yearEnd || '-'}</span> },
              ]}
            />
          </div>
          <div className="col-span-5 flex flex-col gap-3">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--muted-foreground)] m-0">Performance by group</p>
            {groupStatsData.map((g: any) => {
              const total = g.winLoss.reduce((s: number, i: any) => s + i.value, 0) || 1;
              return (
                <div key={g.name} className="rounded-2xl border border-[var(--border)] bg-[var(--muted)]/20 p-4">
                  <div className="flex items-center justify-between mb-2"><span className="text-[12px] font-semibold">{g.name}</span><span className="text-[10px] text-[var(--muted-foreground)]">{total} ops</span></div>
                  <div className="flex h-2 overflow-hidden rounded-full bg-[var(--muted)] mb-2">
                    {g.winLoss.map((item: any) => { const c = item.name === 'Win' ? winLossColors.Win : item.name === 'Loss' ? winLossColors.Loss : winLossColors.Open; return <div key={item.name} style={{ width: `${(item.value / total) * 100}%`, backgroundColor: c }} />; })}
                  </div>
                  <div className="flex gap-3 text-[10px] text-[var(--muted-foreground)]">
                    {g.winLoss.map((item: any) => { const c = item.name === 'Win' ? winLossColors.Win : item.name === 'Loss' ? winLossColors.Loss : winLossColors.Open; return <span key={item.name} className="inline-flex items-center gap-1"><span className="size-1.5 rounded-full" style={{ backgroundColor: c }} />{item.name} <span className="font-semibold text-[var(--foreground)]">{item.value}</span></span>; })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </PDFPage>
      <PDFPage>
        <PDFSectionHeader index="05" title="PODS Team & Coverage" subtitle="People behind execution and market footprint" icon={Award} />
        <div className="grid grid-cols-12 gap-4 mb-4">
          <div className="col-span-7 rounded-2xl border border-[var(--border)] bg-[var(--muted)]/20 p-5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--muted-foreground)] m-0 mb-4">Core team</p>
            <div className="grid grid-cols-2 gap-3">
              {podsMembers.map((m) => (
                <div key={m.email} className="flex items-center gap-3 rounded-xl border border-[var(--border)] bg-[var(--card)] p-3">
                  <div className="size-9 rounded-full bg-[var(--primary)]/10 text-[var(--primary)] flex items-center justify-center text-[11px] font-semibold ring-1 ring-[var(--primary)]/15">
                    {m.name.split(' ').filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-semibold text-[var(--foreground)] m-0 truncate">{m.name}</p>
                    <p className="text-[9px] text-[var(--muted-foreground)] m-0 truncate">{m.email}</p>
                  </div>
                  <ShieldCheck size={14} className="text-[var(--chart-3)] shrink-0" />
                </div>
              ))}
            </div>
          </div>
          <div className="col-span-5 rounded-2xl border border-[var(--border)] bg-[var(--muted)]/20 p-5 flex flex-col">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--muted-foreground)] m-0 mb-3">System topology</p>
            <div className="flex-1 flex items-center justify-center rounded-xl bg-[var(--card)] border border-[var(--border)] p-3">
              <img src="/Topology.png" alt="Topology" className="max-h-[210px] w-full object-contain mix-blend-multiply" />
            </div>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4 flex-1 min-h-0">
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--muted)]/20 p-4 flex flex-col">
            <div className="flex items-center gap-2 mb-3"><MapIcon size={14} className="text-[var(--muted-foreground)]" /><p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--muted-foreground)] m-0">Brazil footprint</p></div>
            <div className="flex-1 flex items-center justify-center bg-[var(--card)] border border-[var(--border)] rounded-xl p-2"><img src="/Brazil Map.png" alt="Brazil Map" className="max-h-[220px] w-full object-contain mix-blend-multiply" /></div>
          </div>
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--muted)]/20 p-4 flex flex-col">
            <div className="flex items-center gap-2 mb-3"><Globe2 size={14} className="text-[var(--muted-foreground)]" /><p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--muted-foreground)] m-0">LATAM expansion</p></div>
            <div className="flex-1 flex items-center justify-center bg-[var(--card)] border border-[var(--border)] rounded-xl p-2"><img src="/Latam Map.png" alt="LATAM Map" className="max-h-[220px] w-full object-contain mix-blend-multiply" /></div>
          </div>
        </div>
      </PDFPage>
      <PDFPage>
        <PDFSectionHeader index="06" title="Strategy & Regulatory Context" subtitle="Key regulations and OKRs guiding execution" icon={Target} />
        <div className="grid grid-cols-12 gap-4 flex-1 min-h-0">
          <div className="col-span-5 flex flex-col gap-3">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--muted-foreground)] m-0">Key regulations</p>
            {regulations.map((r) => (
              <div key={r.id} className="rounded-2xl border border-[var(--border)] bg-[var(--muted)]/20 p-4">
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span className="text-[9px] font-semibold tracking-[0.12em] uppercase text-[var(--primary)]">{r.tag}</span>
                  <span className="text-[9px] text-[var(--muted-foreground)]">{r.date}</span>
                </div>
                <p className="text-[12px] font-semibold text-[var(--foreground)] m-0">{r.title}</p>
                <p className="text-[10px] leading-relaxed text-[var(--muted-foreground)] m-0 mt-1.5">{r.description}</p>
              </div>
            ))}
          </div>
          <div className="col-span-7 flex flex-col min-h-0 gap-4">
            <div className="flex-1 min-h-0">
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--muted-foreground)] m-0 mb-3">OKR results 2025</p>
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] overflow-hidden">
                <Table>
                  <TableHeader><TableRow className="bg-[var(--muted)]/40 hover:bg-[var(--muted)]/40"><TableHead className="h-9 px-3 text-[9px] uppercase tracking-[0.14em]">Objective</TableHead><TableHead className="h-9 px-3 text-[9px] uppercase tracking-[0.14em] w-[38%]">Delivery</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {staticKeyResults.slice(0, 6).map((r) => (
                      <TableRow key={r.id} className="border-[var(--border)]"><TableCell className="px-3 py-2 text-[10px] text-[var(--foreground)]">{short(r.goal, 78)}</TableCell><TableCell className="px-3 py-2 text-[10px] text-[var(--muted-foreground)]">{short(r.delivery, 52)}</TableCell></TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
            <div className="flex-1 min-h-0">
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--muted-foreground)] m-0 mb-3">Objectives 2026</p>
              <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] overflow-hidden">
                <Table>
                  <TableHeader><TableRow className="bg-[var(--muted)]/40 hover:bg-[var(--muted)]/40"><TableHead className="h-9 px-3 text-[9px] uppercase tracking-[0.14em]">Objective</TableHead><TableHead className="h-9 px-3 text-[9px] uppercase tracking-[0.14em] w-[28%] text-right">Target</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {staticKeyObjectives.slice(0, 6).map((r) => (
                      <TableRow key={r.id} className="border-[var(--border)]"><TableCell className="px-3 py-2 text-[10px] text-[var(--foreground)]">{short(r.goal, 78)}</TableCell><TableCell className="px-3 py-2 text-[10px] font-semibold text-[var(--foreground)] text-right">{short(r.delivery, 24)}</TableCell></TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          </div>
        </div>
      </PDFPage>
    </div>
  );
};




