'use client';

import React from 'react';
import { Briefcase, Activity, Trophy, XCircle, Target, ShieldCheck, TrendingUp, Loader2 } from 'lucide-react';
import PageTransition from '../components/PageTransition';
import { useAMIReport } from '../hooks/useAMIReport';
import { ReportPDF } from '../components/Report/ReportPDF';
import { ReportControls } from '../components/Report/ReportControls';
import { Badge } from '../components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';

export default function AMIWinLossReport() {
  const report = useAMIReport();
  const {
    data2026,
    data2025,
    filtered2026,
    filtered2025,
    metrics2026,
    metrics2025,
    loading,
    error,
    filterState,
    setFilter,
    resetFilters,
    businessStageData,
    ecosystemData,
    utilitiesCountData,
    countryData,
    priorityData,
    attentionTable,
    isWin,
    t,
  } = report;

  // Build filter options (distinct values per dimension from 2026 data)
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

  if (loading) {
    return (
      <PageTransition>
        <div className="flex min-h-[60vh] items-center justify-center">
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--card)] px-8 py-10 shadow-[var(--shadow-subtle)]">
            <Loader2 className="size-6 animate-spin text-[var(--primary)]" />
            <p className="text-sm font-medium text-[var(--foreground)]">Carregando Relatório Anual 2026</p>
            <p className="text-xs text-[var(--muted-foreground)]">Consolidando oportunidades de 2026 e 2025...</p>
          </div>
        </div>
      </PageTransition>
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
        </div>
      </PageTransition>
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
        </div>
      </PageTransition>
    );
  }

  const metricCards = [
    {
      title: t.opp.total || 'Total',
      value: metrics2026.total,
      hint: `${metrics2026.coverage} utilidades`,
      icon: Briefcase,
      tone: 'text-[var(--primary)] bg-[var(--primary)]/10 ring-[var(--primary)]/15',
    },
    {
      title: 'Andamento',
      value: metrics2026.open,
      hint: `${metrics2026.openQty.toLocaleString('pt-BR')} unidades`,
      icon: Activity,
      tone: 'text-[var(--chart-2)] bg-[var(--chart-2)]/10 ring-[var(--chart-2)]/15',
    },
    {
      title: 'Ganhas',
      value: metrics2026.wins,
      hint: `${metrics2026.wonQty.toLocaleString('pt-BR')} un. ganhas`,
      icon: Trophy,
      tone: 'text-[var(--chart-3)] bg-[var(--chart-3)]/10 ring-[var(--chart-3)]/15',
    },
    {
      title: 'Perdidas',
      value: metrics2026.losses,
      hint: `${metrics2026.closed} fechadas`,
      icon: XCircle,
      tone: 'text-[var(--destructive)] bg-[var(--destructive)]/10 ring-[var(--destructive)]/15',
    },
    {
      title: 'Conversão',
      value: `${metrics2026.winRate.toFixed(1)}%`,
      hint: 'Taxa de conversão comercial',
      icon: Target,
      tone: 'text-[var(--chart-4)] bg-[var(--chart-4)]/10 ring-[var(--chart-4)]/15',
    },
    {
      title: 'Homologação',
      value: `${metrics2026.homologationRate.toFixed(1)}%`,
      hint: 'Taxa de homologação técnica',
      icon: ShieldCheck,
      tone: 'text-[var(--chart-5)] bg-[var(--chart-5)]/10 ring-[var(--chart-5)]/15',
    },
    {
      title: 'Progresso Médio',
      value: `${metrics2026.avgProgress.toFixed(0)}%`,
      hint: 'Média de progresso das oportunidades',
      icon: TrendingUp,
      tone: 'text-[var(--foreground)] bg-[var(--muted)] ring-[var(--border)]',
    },
  ];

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
        </div>

        <ReportPDF
          data2026={data2026}
          data2025={data2025}
          filtered2026={filtered2026}
          filtered2025={filtered2025}
          metrics2026={metrics2026}
          metrics2025={metrics2025}
          filterState={filterState}
          setFilter={setFilter}
          resetFilters={resetFilters}
          businessStageData={businessStageData}
          ecosystemData={ecosystemData}
          utilitiesCountData={utilitiesCountData}
          countryData={countryData}
          priorityData={priorityData}
          attentionTable={attentionTable}
          isWin={isWin}
        />
      </div>
    </PageTransition>
  );
}
