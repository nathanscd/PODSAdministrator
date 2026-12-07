import React from 'react';
import { Activity, Briefcase, ShieldCheck, Target } from 'lucide-react';
import type { Opportunity } from '../../types';
import { PDFPage, PDFSectionHeader } from './pdf/PDFPrimitives';
import { PDFDataTable } from './pdf/PDFDataTable';
import { PDFBar, PDFDonut, PDFLine } from './pdf/PDFCharts';

interface ReportPDFProps {
  data2026: Opportunity[];
  data2025: Opportunity[];
  filtered2026: Opportunity[];
  filtered2025: Opportunity[];
  metrics2026: {
    total: number; open: number; closed: number; wins: number; losses: number;
    winRate: number; openQty: number; wonQty: number; coverage: number;
    countries: number; homologationRate: number; avgProgress: number;
  };
  metrics2025: {
    total: number; open: number; closed: number; wins: number; losses: number;
    winRate: number; openQty: number; wonQty: number; coverage: number;
    countries: number; homologationRate: number; avgProgress: number;
  };
  filterState: {
    product: string; ecosystem: string; utility: string;
    country: string; kam: string; technicalSalesGroup: string;
  };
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

const fmt = (n: number) => Number(n || 0).toLocaleString('pt-BR');
const short = (v: unknown, n = 34) => { const s = String(v || '-').trim(); return s.length > n ? `${s.slice(0, n - 1)}…` : s; };

const activeColors = {
  Win: 'var(--chart-3)',
  Loss: 'var(--destructive)',
  Open: 'var(--chart-2)',
};
const palette = ['var(--chart-1)', 'var(--chart-2)', 'var(--chart-3)', 'var(--chart-4)', 'var(--chart-5)', 'var(--muted-foreground)'];

export const ReportPDF: React.FC<ReportPDFProps> = ({
  filtered2026,
  metrics2026, metrics2025, filterState,
  businessStageData, ecosystemData, utilitiesCountData,
  countryData, priorityData, attentionTable,
}) => {
  const activeFilters = Object.entries(filterState).filter(([, v]) => v !== 'all');

  const comparisonRows = [
    { label: 'Total de oportunidades', v2025: metrics2025.total, v2026: metrics2026.total, isRate: false },
    { label: 'Oportunidades em aberto', v2025: metrics2025.open, v2026: metrics2026.open, isRate: false },
    { label: 'Oportunidades ganhas', v2025: metrics2025.wins, v2026: metrics2026.wins, isRate: false },
    { label: 'Oportunidades perdidas', v2025: metrics2025.losses, v2026: metrics2026.losses, isRate: false },
    { label: 'Taxa de conversão', v2025: metrics2025.winRate, v2026: metrics2026.winRate, isRate: true },
    { label: 'Taxa de homologação', v2025: metrics2025.homologationRate, v2026: metrics2026.homologationRate, isRate: true },
    { label: 'Progresso médio', v2025: metrics2025.avgProgress, v2026: metrics2026.avgProgress, isRate: true },
    { label: 'Países cobertos', v2025: metrics2025.countries, v2026: metrics2026.countries, isRate: false },
    { label: 'Utilidades ativas', v2025: metrics2025.coverage, v2026: metrics2026.coverage, isRate: false },
  ];

  const pctChange = (v2025: number, v2026: number) => {
    if (v2025 === 0) return v2026 > 0 ? 'Nova base' : '0,0 pp';
    return ((v2026 - v2025) / v2025) * 100 > 0 ? `+${(((v2026 - v2025) / v2025) * 100).toFixed(1)} pp` : `${(((v2026 - v2025) / v2025) * 100).toFixed(1)} pp`;
  };

  const absChange = (v2025: number, v2026: number) => {
    const d = v2026 - v2025;
    return d > 0 ? `+${d}` : d.toString();
  };

  function getAggregatedData(opps: any[], key: string) {
    const counts = opps.reduce((acc: Record<string, number>, opp: any) => {
      const val = String(opp[key] || 'Unknown').trim();
      acc[val] = (acc[val] || 0) + 1;
      return acc;
    }, {});
    return Object.entries(counts)
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
  }

  return (
    <div className="bg-transparent">
      {/* Page 1: Cover with metrics */}
      <PDFPage className="!p-0 overflow-hidden bg-[var(--foreground)] text-[var(--background)] border-none">
        <div className="relative z-10 flex flex-col h-full p-[18mm]">
          <div className="flex items-start justify-between">
            <div className="space-y-3">
              <div className="inline-flex items-center gap-2 rounded-full border border-[var(--background)]/15 bg-[var(--background)]/5 px-3 py-1 text-[9px] font-semibold tracking-[0.2em] uppercase text-[var(--background)]/70">
                <span className="size-1.5 rounded-full bg-[var(--chart-3)]" /> Relatório Anual 2026
              </div>
              <img src="/Logo-Hexing.png" alt="Hexing" className="h-9 w-auto brightness-0 invert opacity-90" />
            </div>
            <div className="text-right">
              <p className="text-[10px] font-semibold tracking-[0.22em] uppercase text-[var(--background)]/45 m-0">Período</p>
              <p className="text-5xl font-semibold tracking-tight m-0 mt-1">2026</p>
            </div>
          </div>
          <div className="mt-auto max-w-[140mm]">
            <p className="text-[11px] font-semibold tracking-[0.28em] uppercase text-[var(--background)]/45 m-0">PODS Administrator</p>
            <h1 className="text-[64px] leading-[0.92] font-semibold tracking-tight m-0 mt-4">Relatório<br />Anual de<br />Oportunidades.</h1>
            <p className="text-[13px] leading-relaxed text-[var(--background)]/62 m-0 mt-6 max-w-[110mm]">
              Visão executiva do desempenho de 2026 com comparativo final contra 2025. Dados reais de oportunidades do sistema.
            </p>
          </div>
          <div className="mt-12 grid grid-cols-4 gap-3">
            {[
              { label: 'Oportunidades', value: fmt(metrics2026.total) },
              { label: 'Andamento', value: fmt(metrics2026.open) },
              { label: 'Ganhas', value: fmt(metrics2026.wins) },
              { label: 'Perdidas', value: fmt(metrics2026.losses) },
            ].map((k) => (
              <div key={k.label} className="rounded-2xl border border-[var(--background)]/10 bg-[var(--background)]/5 p-4 backdrop-blur-sm">
                <p className="text-[9px] font-semibold tracking-[0.16em] uppercase text-[var(--background)]/45 m-0">{k.label}</p>
                <p className="text-2xl font-semibold tracking-tight m-0 mt-2">{k.value}</p>
              </div>
            ))}
          </div>
          {activeFilters.length > 0 && (
            <div className="mt-6 p-3 rounded-xl border border-[var(--border)] bg-[var(--background)]/10">
              <p className="text-[9px] font-semibold uppercase tracking-[0.16em] text-[var(--background)]/45 m-0 mb-2">Filtros ativos</p>
              <div className="flex flex-wrap gap-2">
                {activeFilters.map(([key, value]) => (
                  <span key={key} className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[var(--background)]/20 text-[10px]">
                    <span className="font-semibold text-[var(--background)]">{key}</span>: <span className="text-[var(--background)]/80">{value}</span>
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </PDFPage>

      {/* Page 2: Section 2 - Pipeline */}
      <PDFPage className="p-[12mm]">
        <PDFSectionHeader index="02" title="Pipeline de 2026" subtitle="Distribuição por estágio, situação e evolução" icon={Activity} />
        <div className="grid grid-cols-2 gap-4 mb-6">
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--muted-foreground)] m-0 mb-3">Pipeline por estágio comercial</p>
            <PDFBar data={businessStageData.slice(0, 6)} layout="vertical" color="var(--chart-1)" height={230} />
          </div>
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5 flex flex-col">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--muted-foreground)] m-0 mb-2">Situação das oportunidades</p>
            <p className="text-sm font-semibold text-[var(--foreground)] m-0 mb-2">Oportunidades fechadas</p>
            <div className="flex-1 flex items-center justify-center">
              <PDFDonut data={[
                { name: 'Ganhas', value: metrics2026.wins },
                { name: 'Perdidas', value: metrics2026.losses },
              ]} colors={[activeColors.Win, activeColors.Loss]} height={190} inner={58} outer={78} />
            </div>
            <div className="space-y-2 mt-2">
              <div className="flex items-center justify-between text-[11px]">
                <div className="flex items-center gap-2"><span className="size-2 rounded-full" style={{ backgroundColor: activeColors.Win }} /><span className="text-[var(--muted-foreground)]">Ganhas</span></div>
                <span className="font-semibold tabular-nums">{metrics2026.wins}</span>
              </div>
              <div className="flex items-center justify-between text-[11px]">
                <div className="flex items-center gap-2"><span className="size-2 rounded-full" style={{ backgroundColor: activeColors.Loss }} /><span className="text-[var(--muted-foreground)]">Perdidas</span></div>
                <span className="font-semibold tabular-nums">{metrics2026.losses}</span>
              </div>
            </div>
          </div>
        </div>
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5">
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--muted-foreground)] m-0 mb-3">Evolução de oportunidades por mês</p>
          <p className="text-sm font-semibold text-[var(--foreground)] m-0 mb-4">Novas oportunidades, ganhas e perdidas em 2026</p>
          <PDFLine
            data={[
              { name: 'Jan', Open: metrics2026.open, Win: metrics2026.wins, Loss: metrics2026.losses },
            ]}
            lines={[
              { key: 'Open', color: activeColors.Open },
              { key: 'Win', color: activeColors.Win },
              { key: 'Loss', color: activeColors.Loss },
            ]}
            height={200}
          />
        </div>
      </PDFPage>

      {/* Page 3: Section 3 - Portfolio */}
      <PDFPage className="p-[12mm]">
        <PDFSectionHeader index="03" title="Portfólio de 2026" subtitle="Composição por produto, ecossistema, utilidade e geografia" icon={Briefcase} />
        <div className="grid grid-cols-3 gap-4 mb-6">
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--muted-foreground)] m-0 mb-3">Por ecossistema</p>
            <div className="flex items-center justify-center"><PDFDonut data={ecosystemData.slice(0, 6)} colors={palette} height={160} inner={48} outer={68} /></div>
            <div className="space-y-1.5 mt-3">{ecosystemData.slice(0, 5).map((e: any, i: number) => (
              <div key={e.name} className="flex items-center gap-2 text-[10px]">
                <span className="size-2 rounded-full" style={{ backgroundColor: palette[i % palette.length] }} />
                <span className="flex-1 truncate text-[var(--muted-foreground)]">{e.name}</span>
                <span className="font-semibold tabular-nums">{e.value}</span>
              </div>
            ))}</div>
          </div>
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--muted-foreground)] m-0 mb-3">Top utilities</p>
            <PDFBar data={utilitiesCountData.slice(0, 6)} color="var(--chart-4)" height={230} />
          </div>
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--muted-foreground)] m-0 mb-3">Por produto</p>
            <PDFBar data={getAggregatedData(filtered2026, 'product').slice(0, 6)} layout="vertical" color="var(--chart-2)" height={230} />
          </div>
        </div>
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5 flex-1 min-h-0">
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--muted-foreground)] m-0 mb-3">Distribuição geográfica</p>
          <PDFBar data={countryData.slice(0, 8)} layout="vertical" color="var(--chart-5)" height={230} />
        </div>
      </PDFPage>

      {/* Page 4: Section 4 - Technical + Attention */}
      <PDFPage className="p-[12mm]">
        <PDFSectionHeader index="04" title="Desempenho Técnico e Acompanhamento" subtitle="Homologações, progresso e oportunidades que merecem atenção" icon={ShieldCheck} />
        <div className="grid grid-cols-2 gap-4 mb-6">
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5 flex flex-col">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--muted-foreground)] m-0 mb-2">Status de homologação</p>
            <p className="text-sm font-semibold text-[var(--foreground)] m-0 mb-2">Oportunidades homologadas vs não homologadas</p>
            <div className="flex-1 flex items-center justify-center">
              <PDFDonut data={[
                { name: 'Homologadas', value: metrics2026.homologationRate > 0 ? Math.round(metrics2026.homologationRate) : 0 },
                { name: 'Não homologadas', value: 100 - Math.round(metrics2026.homologationRate) },
              ]} colors={[activeColors.Win, activeColors.Open]} height={190} inner={58} outer={78} />
            </div>
          </div>
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--muted-foreground)] m-0 mb-3">Progresso médio por utilidade</p>
            <PDFBar data={priorityData.slice(0, 6)} color="var(--chart-1)" height={230} />
          </div>
        </div>
        <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5">
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--muted-foreground)] m-0 mb-3">Oportunidades que merecem atenção</p>
          <p className="text-sm font-semibold text-[var(--foreground)] m-0 mb-3">Ordenadas por prioridade e progresso</p>
          <PDFDataTable
            compact
            rows={attentionTable.slice(0, 10)}
            rowKey={(r: any, i: number) => r.id || String(i)}
            empty="Nenhuma oportunidade em aberto."
            columns={[
              { key: 'priority', header: 'Prioridade', className: 'w-[14%]', cell: (r: any) => <span className="text-[10px] font-medium">{r.priority || '-'}</span> },
              { key: 'progress', header: 'Progresso', className: 'text-right w-[12%]', cell: (r: any) => <span className="tabular-nums">{Math.max(0, Math.min(100, Number(r.progress || 0)))}%</span> },
              { key: 'lastDiscussion', header: 'Última discussão', className: 'w-[18%]', cell: (r: any) => <span className="text-[10px] text-[var(--muted-foreground)]">{r.lastCustomerDiscussion || '—'}</span> },
              { key: 'utility', header: 'Utility', className: 'w-[18%]', cell: (r: any) => short(r.utility, 22) },
              { key: 'desc', header: 'Oportunidade', className: 'w-[28%]', cell: (r: any) => short(r.description, 38) },
              { key: 'stage', header: 'Estágio', className: 'w-[10%]', cell: (r: any) => <span className="text-[10px] text-[var(--muted-foreground)]">{short(r.businessStages, 20)}</span> },
            ]}
          />
        </div>
      </PDFPage>

      {/* Page 5: Section 5 - Comparison 2025 x 2026 */}
      <PDFPage className="p-[12mm]">
        <PDFSectionHeader index="05" title="Comparativo 2025 × 2026" subtitle="Variação absoluta e percentual entre os anos" icon={Target} />
        <div className="mb-6">
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--muted-foreground)] m-0 mb-3">Tabela comparativa de indicadores</p>
          <PDFDataTable
            compact
            rows={comparisonRows}
            rowKey={(r: any) => r.label}
            columns={[
              { key: 'label', header: 'Indicador', className: 'w-[30%]', cell: (r: any) => <span className="font-medium">{r.label}</span> },
              { key: 'v2025', header: '2025', className: 'text-right w-[15%]', cell: (r: any) => <span className="tabular-nums">{r.isRate ? `${r.v2025.toFixed(1)}%` : fmt(r.v2025)}</span> },
              { key: 'v2026', header: '2026', className: 'text-right w-[15%]', cell: (r: any) => <span className="tabular-nums">{r.isRate ? `${r.v2026.toFixed(1)}%` : fmt(r.v2026)}</span> },
              { key: 'abs', header: 'Variação absoluta', className: 'text-right w-[20%]', cell: (r: any) => <span className="tabular-nums">{r.isRate ? `${(r.v2026 - r.v2025).toFixed(1)} pp` : absChange(r.v2025, r.v2026)}</span> },
              { key: 'pct', header: 'Variação %', className: 'text-right w-[20%]', cell: (r: any) => <span className="tabular-nums">{pctChange(r.v2025, r.v2026)}</span> },
            ]}
          />
        </div>
        <div className="grid grid-cols-2 gap-4 mb-4">
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--muted-foreground)] m-0 mb-3">Volume de oportunidades 2025 × 2026</p>
            <PDFBar data={[
              { name: '2025', value: metrics2025.total },
              { name: '2026', value: metrics2026.total },
            ]} color="var(--chart-1)" height={200} />
          </div>
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--muted-foreground)] m-0 mb-3">Taxa de conversão 2025 × 2026</p>
            <PDFBar data={[
              { name: '2025', value: metrics2025.winRate },
              { name: '2026', value: metrics2026.winRate },
            ]} color="var(--chart-3)" height={200} />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--muted-foreground)] m-0 mb-3">Taxa de homologação 2025 × 2026</p>
            <PDFBar data={[
              { name: '2025', value: metrics2025.homologationRate },
              { name: '2026', value: metrics2026.homologationRate },
            ]} color="var(--chart-5)" height={200} />
          </div>
          <div className="rounded-2xl border border-[var(--border)] bg-[var(--card)] p-5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--muted-foreground)] m-0 mb-3">Cobertura (utilidades/países) 2025 × 2026</p>
            <PDFBar data={[
              { name: '2025', value: metrics2025.coverage + metrics2025.countries },
              { name: '2026', value: metrics2026.coverage + metrics2026.countries },
            ]} color="var(--chart-2)" height={200} />
          </div>
        </div>
      </PDFPage>
    </div>
  );
};
