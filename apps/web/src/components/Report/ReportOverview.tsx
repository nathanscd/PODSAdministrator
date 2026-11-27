import React, { useMemo } from 'react';
import { BarChart3, Building2, Globe2, Layers3, ListChecks, PieChart as PieChartIcon, TrendingUp } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  XAxis,
  YAxis,
} from 'recharts';
import { Opportunity } from '../../types';
import { Badge } from '../ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../ui/card';
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from '../ui/chart';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../ui/table';

interface ReportOverviewProps {
  evolutionData: any[];
  groupStatsData: any[];
  winLossColors: { Win: string; Loss: string; Open: string };
  businessStageData: Array<{ name: string; value: number }>;
  ecosystemData: Array<{ name: string; value: number }>;
  utilitiesCountData: Array<{ name: string; value: number }>;
  priorityData: Array<{ name: string; value: number }>;
  countryData: Array<{ name: string; value: number }>;
  topOpenOpportunities: Opportunity[];
  recentClosedOpportunities: Opportunity[];
  isWin: (stage?: string, status?: string) => boolean;
}

const evolutionConfig = {
  Win: { label: 'Ganhos', color: 'var(--chart-3)' },
  Loss: { label: 'Perdas', color: 'var(--destructive)' },
  Open: { label: 'Em aberto', color: 'var(--chart-2)' },
} satisfies ChartConfig;

export const ReportOverview: React.FC<ReportOverviewProps> = ({
  evolutionData,
  groupStatsData,
  winLossColors,
  businessStageData,
  ecosystemData,
  utilitiesCountData,
  priorityData,
  countryData,
  topOpenOpportunities,
  recentClosedOpportunities,
  isWin,
}) => {
  const topUtilities = useMemo(() => utilitiesCountData.slice(0, 7), [utilitiesCountData]);
  const topStages = useMemo(() => businessStageData.slice(0, 7), [businessStageData]);
  const palette = ['var(--chart-1)', 'var(--chart-2)', 'var(--chart-3)', 'var(--chart-4)', 'var(--chart-5)', 'var(--muted-foreground)'];
  const ecosystemTotal = ecosystemData.reduce((s, i) => s + i.value, 0) || 1;

  return (
    <div className="space-y-4 print:space-y-3">
      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2 border-[var(--border)] shadow-[var(--shadow-subtle)]">
          <CardHeader className="pb-2">
            <div className="flex items-center gap-2">
              <div className="flex size-8 items-center justify-center rounded-lg bg-[var(--primary)]/10 text-[var(--primary)] ring-1 ring-[var(--primary)]/15"><TrendingUp className="size-4" /></div>
              <div><CardTitle>Evolução do pipeline</CardTitle><CardDescription>Histórico de ganhos, perdas e oportunidades abertas.</CardDescription></div>
            </div>
          </CardHeader>
          <CardContent>
            {evolutionData.length ? (
              <ChartContainer config={evolutionConfig} className="h-[300px] w-full">
                <LineChart data={evolutionData} margin={{ left: -12, right: 8, top: 8 }}>
                  <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
                  <XAxis dataKey="name" tickLine={false} axisLine={false} tickMargin={8} tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }} />
                  <YAxis tickLine={false} axisLine={false} tickMargin={8} tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }} />
                  <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
                  <Line type="monotone" dataKey="Open" stroke={winLossColors.Open} strokeWidth={2.5} dot={false} />
                  <Line type="monotone" dataKey="Win" stroke={winLossColors.Win} strokeWidth={2.5} dot={false} />
                  <Line type="monotone" dataKey="Loss" stroke={winLossColors.Loss} strokeWidth={2.5} dot={false} />
                </LineChart>
              </ChartContainer>
            ) : <EmptyChart label="Crie snapshots para visualizar evolução histórica." />}
          </CardContent>
        </Card>

        <Card className="border-[var(--border)] shadow-[var(--shadow-subtle)]">
          <CardHeader className="pb-2">
            <div className="flex items-center gap-2">
              <div className="flex size-8 items-center justify-center rounded-lg bg-[var(--chart-2)]/10 text-[var(--chart-2)] ring-1 ring-[var(--chart-2)]/15"><PieChartIcon className="size-4" /></div>
              <div><CardTitle>Ecossistema</CardTitle><CardDescription>Distribuição do pipeline ativo.</CardDescription></div>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {ecosystemData.length ? (
              <>
                <ChartContainer config={{ value: { label: 'Oportunidades' } }} className="mx-auto h-[180px] w-full max-w-[220px]">
                  <PieChart><ChartTooltip cursor={false} content={<ChartTooltipContent hideLabel />} />
                    <Pie data={ecosystemData} dataKey="value" nameKey="name" innerRadius={54} outerRadius={76} strokeWidth={4}>
                      {ecosystemData.map((e, i) => <Cell key={e.name} fill={palette[i % palette.length]} stroke="var(--card)" />)}
                    </Pie>
                  </PieChart>
                </ChartContainer>
                <div className="space-y-1.5">{ecosystemData.slice(0, 5).map((item, i) => (
                  <div key={item.name} className="flex items-center gap-2 text-xs">
                    <span className="size-2 rounded-full" style={{ backgroundColor: palette[i % palette.length] }} />
                    <span className="flex-1 truncate text-[var(--muted-foreground)]">{item.name}</span>
                    <span className="font-medium tabular-nums">{item.value}</span>
                    <span className="w-9 text-right text-[var(--muted-foreground)] tabular-nums">{Math.round((item.value / ecosystemTotal) * 100)}%</span>
                  </div>
                ))}</div>
              </>
            ) : <EmptyChart label="Sem dados de ecossistema." />}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <ChartCard title="Etapas de negócio" description="Concentração do pipeline ativo por estágio." icon={<BarChart3 className="size-4" />} tone="text-[var(--chart-1)] bg-[var(--chart-1)]/10 ring-[var(--chart-1)]/15">
          {topStages.length ? (
            <ChartContainer config={{ value: { label: 'Oportunidades', color: 'var(--chart-1)' } }} className="h-[290px] w-full">
              <BarChart data={topStages} layout="vertical" margin={{ left: 8, right: 16 }}>
                <CartesianGrid horizontal={false} stroke="var(--border)" strokeDasharray="3 3" />
                <XAxis type="number" tickLine={false} axisLine={false} tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }} />
                <YAxis dataKey="name" type="category" width={130} tickLine={false} axisLine={false} tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }} />
                <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
                <Bar dataKey="value" fill="var(--color-value)" radius={[0, 8, 8, 0]} />
              </BarChart>
            </ChartContainer>
          ) : <EmptyChart label="Sem dados de etapas." />}
        </ChartCard>

        <ChartCard title="Top utilities" description="Utilities com maior volume de oportunidades abertas." icon={<Building2 className="size-4" />} tone="text-[var(--chart-4)] bg-[var(--chart-4)]/10 ring-[var(--chart-4)]/15">
          {topUtilities.length ? (
            <ChartContainer config={{ value: { label: 'Oportunidades', color: 'var(--chart-4)' } }} className="h-[290px] w-full">
              <BarChart data={topUtilities} margin={{ left: -12, right: 8, top: 8 }}>
                <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
                <XAxis dataKey="name" tickLine={false} axisLine={false} tickMargin={8} tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }} interval={0} angle={-18} height={58} textAnchor="end" />
                <YAxis tickLine={false} axisLine={false} tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }} />
                <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
                <Bar dataKey="value" fill="var(--color-value)" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ChartContainer>
          ) : <EmptyChart label="Sem dados de utilities." />}
        </ChartCard>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <ChartCard title="Prioridade do pipeline" description="Onde a atenção da gestão deve focar." icon={<Layers3 className="size-4" />} tone="text-[var(--chart-5)] bg-[var(--chart-5)]/10 ring-[var(--chart-5)]/15">
          {priorityData.length ? (
            <div className="space-y-3">
              {priorityData.map((item, i) => {
                const total = priorityData.reduce((s, p) => s + p.value, 0) || 1;
                const pct = Math.round((item.value / total) * 100);
                return (
                  <div key={item.name} className="space-y-1.5">
                    <div className="flex items-center justify-between text-sm"><span className="text-[var(--muted-foreground)]">{item.name}</span><span className="font-medium tabular-nums">{item.value} <span className="text-xs text-[var(--muted-foreground)]">({pct}%)</span></span></div>
                    <div className="h-2 rounded-full bg-[var(--muted)]"><div className="h-2 rounded-full" style={{ width: `${pct}%`, backgroundColor: palette[i % palette.length] }} /></div>
                  </div>
                );
              })}
            </div>
          ) : <EmptyChart label="Sem dados de prioridade." />}
        </ChartCard>

        <ChartCard title="Países" description="Distribuição geográfica das oportunidades abertas." icon={<Globe2 className="size-4" />} tone="text-[var(--chart-2)] bg-[var(--chart-2)]/10 ring-[var(--chart-2)]/15">
          {countryData.length ? (
            <ChartContainer config={{ value: { label: 'Oportunidades', color: 'var(--chart-2)' } }} className="h-[250px] w-full">
              <BarChart data={countryData.slice(0, 6)} margin={{ left: -12, right: 8, top: 8 }}>
                <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 3" />
                <XAxis dataKey="name" tickLine={false} axisLine={false} tickMargin={8} tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }} interval={0} angle={-18} height={50} textAnchor="end" />
                <YAxis tickLine={false} axisLine={false} tick={{ fill: 'var(--muted-foreground)', fontSize: 12 }} />
                <ChartTooltip cursor={false} content={<ChartTooltipContent />} />
                <Bar dataKey="value" fill="var(--color-value)" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ChartContainer>
          ) : <EmptyChart label="Sem dados de país." />}
        </ChartCard>

        <Card className="border-[var(--border)] shadow-[var(--shadow-subtle)]">
          <CardHeader className="pb-3"><CardTitle className="text-base">Desempenho por grupo</CardTitle><CardDescription>Ganhos, perdas e aberto por cluster.</CardDescription></CardHeader>
          <CardContent className="space-y-4">
            {groupStatsData.map((g) => {
              const total = g.winLoss.reduce((s: number, i: { value: number }) => s + i.value, 0) || 1;
              return (
                <div key={g.name} className="space-y-2 rounded-xl border border-[var(--border)] bg-[var(--background)]/40 p-3">
                  <div className="flex items-center justify-between"><span className="text-sm font-medium">{g.name}</span><span className="text-xs text-[var(--muted-foreground)]">{total} ops</span></div>
                  <div className="flex h-2 overflow-hidden rounded-full bg-[var(--muted)]">
                    {g.winLoss.map((item: { name: string; value: number }) => {
                      const color = item.name === 'Win' ? winLossColors.Win : item.name === 'Loss' ? winLossColors.Loss : winLossColors.Open;
                      return <div key={item.name} style={{ width: `${(item.value / total) * 100}%`, backgroundColor: color }} />;
                    })}
                  </div>
                  <div className="flex flex-wrap gap-2 text-[11px] text-[var(--muted-foreground)]">
                    {g.winLoss.map((item: { name: string; value: number }) => (
                      <span key={item.name} className="inline-flex items-center gap-1"><span className="size-2 rounded-full" style={{ backgroundColor: item.name === 'Win' ? winLossColors.Win : item.name === 'Loss' ? winLossColors.Loss : winLossColors.Open }} />{item.name}: <span className="font-medium text-[var(--foreground)]">{item.value}</span></span>
                    ))}
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <OppTable title="Top oportunidades em aberto" description="Prioridade por impacto e volume." icon={<ListChecks className="size-4" />} rows={topOpenOpportunities} empty="Nenhuma oportunidade aberta." renderStatus={(opp) => <Badge variant="secondary" className="rounded-full">{opp.businessStages || '-'}</Badge>} />
        <OppTable title="Fechamentos recentes" description="Últimos ganhos e perdas para leitura executiva." icon={<TrendingUp className="size-4" />} rows={recentClosedOpportunities} empty="Nenhum fechamento no período." renderStatus={(opp) => <Badge variant={isWin(opp.businessStages, opp.status) ? 'outline' : 'secondary'} className={isWin(opp.businessStages, opp.status) ? 'rounded-full border-[var(--chart-3)]/30 bg-[var(--chart-3)]/10 text-[var(--chart-3)]' : 'rounded-full border-[var(--destructive)]/30 bg-[var(--destructive)]/10 text-[var(--destructive)]'}>{isWin(opp.businessStages, opp.status) ? 'Win' : 'Loss'}</Badge>} />
      </div>
    </div>
  );
};

function ChartCard({ title, description, icon, tone, children }: { title: string; description: string; icon: React.ReactNode; tone: string; children: React.ReactNode }) {
  return (
    <Card className="border-[var(--border)] shadow-[var(--shadow-subtle)]">
      <CardHeader className="pb-2">
        <div className="flex items-center gap-2">
          <div className={`flex size-8 items-center justify-center rounded-lg ring-1 ${tone}`}>{icon}</div>
          <div><CardTitle>{title}</CardTitle><CardDescription>{description}</CardDescription></div>
        </div>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

function EmptyChart({ label }: { label: string }) {
  return <div className="flex h-[240px] items-center justify-center rounded-xl border border-dashed border-[var(--border)] text-sm text-[var(--muted-foreground)]">{label}</div>;
}

function OppTable({ title, description, icon, rows, empty, renderStatus }: { title: string; description: string; icon: React.ReactNode; rows: Opportunity[]; empty: string; renderStatus: (opp: Opportunity) => React.ReactNode }) {
  return (
    <Card className="border-[var(--border)] shadow-[var(--shadow-subtle)]">
      <CardHeader className="pb-2">
        <div className="flex items-center gap-2">
          <div className="flex size-8 items-center justify-center rounded-lg bg-[var(--muted)] text-[var(--foreground)] ring-1 ring-[var(--border)]">{icon}</div>
          <div><CardTitle className="text-base">{title}</CardTitle><CardDescription>{description}</CardDescription></div>
        </div>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader><TableRow><TableHead>Utility</TableHead><TableHead>Conta / descrição</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Qtd.</TableHead></TableRow></TableHeader>
          <TableBody>
            {rows.length ? rows.map((opp) => (
              <TableRow key={opp.id}>
                <TableCell className="font-medium">{opp.utility || '-'}</TableCell>
                <TableCell className="max-w-[240px]"><div className="truncate text-[var(--foreground)]">{opp.description || '-'}</div><div className="truncate text-xs text-[var(--muted-foreground)]">{opp.country || '—'} · {opp.priority || 'Sem prioridade'}</div></TableCell>
                <TableCell>{renderStatus(opp)}</TableCell>
                <TableCell className="text-right tabular-nums">{Number(opp.quantity || 0).toLocaleString('pt-BR')}</TableCell>
              </TableRow>
            )) : <TableRow><TableCell colSpan={4} className="h-24 text-center text-[var(--muted-foreground)]">{empty}</TableCell></TableRow>}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  );
}
