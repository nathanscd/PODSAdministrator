'use client';

import { Activity, Briefcase, FileDown, Globe2, Loader2, Target, TrendingUp, Trophy, XCircle } from 'lucide-react';
import PageTransition from '../components/PageTransition';
import { useAMIReport } from '../hooks/useAMIReport';
import { ReportControls } from '../components/Report/ReportControls';
import { ReportOverview } from '../components/Report/ReportOverview';
import { ReportPDF } from '../components/Report/ReportPDF';
import { Badge } from '../components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../components/ui/card';

export default function AMIWinLossReport() {
  const report = useAMIReport();
  const {
    snapshots,
    selectedSnapshotId,
    setSelectedSnapshotId,
    viewMode,
    setViewMode,
    loading,
    isExporting,
    zoomLevel,
    reportRef,
    COLORS,
    STACK_COLORS,
    WIN_LOSS_COLORS,
    handleZoomIn,
    handleZoomOut,
    handleResetZoom,
    businessStageData,
    ecosystemData,
    stackedChartData,
    allUtilities,
    utilitiesCountData,
    winLossChunks,
    winLossOnlyTotal,
    groupStatsData,
    openChunks,
    evolutionData,
    reportMetrics,
    priorityData,
    countryData,
    topOpenOpportunities,
    recentClosedOpportunities,
    handleCreateSnapshot,
    handleExportPDF,
    isWin,
  } = report;

  if (loading) {
    return (
      <PageTransition>
        <div className="flex min-h-[60vh] items-center justify-center">
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--card)] px-8 py-10 shadow-[var(--shadow-subtle)]">
            <Loader2 className="size-6 animate-spin text-[var(--primary)]" />
            <p className="text-sm font-medium text-[var(--foreground)]">Carregando report AMI</p>
            <p className="text-xs text-[var(--muted-foreground)]">Consolidando oportunidades e snapshots...</p>
          </div>
        </div>
      </PageTransition>
    );
  }

  const metricCards = [
    { title: 'Oportunidades', value: reportMetrics.total, hint: `${reportMetrics.coverage} utilities`, icon: Briefcase, tone: 'text-[var(--primary)] bg-[var(--primary)]/10 ring-[var(--primary)]/15' },
    { title: 'Pipeline aberto', value: reportMetrics.open, hint: `${reportMetrics.openQty.toLocaleString('pt-BR')} unidades`, icon: Activity, tone: 'text-[var(--chart-2)] bg-[var(--chart-2)]/10 ring-[var(--chart-2)]/15' },
    { title: 'Ganhos', value: reportMetrics.wins, hint: `${reportMetrics.wonQty.toLocaleString('pt-BR')} un. ganhas`, icon: Trophy, tone: 'text-[var(--chart-3)] bg-[var(--chart-3)]/10 ring-[var(--chart-3)]/15' },
    { title: 'Perdas', value: reportMetrics.losses, hint: `${reportMetrics.closed} fechadas`, icon: XCircle, tone: 'text-[var(--destructive)] bg-[var(--destructive)]/10 ring-[var(--destructive)]/15' },
    { title: 'Win rate', value: `${reportMetrics.winRate.toFixed(1)}%`, hint: 'Taxa de conversão', icon: Target, tone: 'text-[var(--chart-4)] bg-[var(--chart-4)]/10 ring-[var(--chart-4)]/15' },
    { title: 'Cobertura', value: reportMetrics.countries, hint: 'Países no período', icon: Globe2, tone: 'text-[var(--foreground)] bg-[var(--muted)] ring-[var(--border)]' },
  ];

  return (
    <PageTransition>
      <div className="space-y-6">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
          <div className="space-y-2">
            <Badge variant="outline" className="w-fit rounded-full px-3 py-1 text-[var(--muted-foreground)]">
              <TrendingUp className="size-3.5" />
              AMI Performance
            </Badge>
            <h1 className="text-2xl font-semibold tracking-tight text-[var(--foreground)] sm:text-3xl">
              AMI Win/Loss Report
            </h1>
            <p className="max-w-3xl text-sm text-[var(--muted-foreground)]">
              Dashboard executivo para acompanhar pipeline, conversão e distribuição de oportunidades AMI.
            </p>
          </div>
          <Badge variant="secondary" className="w-fit rounded-full px-3 py-1">
            {selectedSnapshotId === 'live' ? 'Dados atuais' : 'Snapshot selecionado'}
          </Badge>
        </div>

        <ReportControls
          viewMode={viewMode}
          setViewMode={setViewMode}
          selectedSnapshotId={selectedSnapshotId}
          setSelectedSnapshotId={setSelectedSnapshotId}
          snapshots={snapshots}
          zoomLevel={zoomLevel}
          handleZoomIn={handleZoomIn}
          handleZoomOut={handleZoomOut}
          handleResetZoom={handleResetZoom}
          handleCreateSnapshot={handleCreateSnapshot}
          handleExportPDF={handleExportPDF}
          isExporting={isExporting}
        />

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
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

        {viewMode === 'overview' ? (
          <ReportOverview
            evolutionData={evolutionData}
            groupStatsData={groupStatsData}
            winLossColors={WIN_LOSS_COLORS}
            businessStageData={businessStageData}
            ecosystemData={ecosystemData}
            utilitiesCountData={utilitiesCountData}
            priorityData={priorityData}
            countryData={countryData}
            topOpenOpportunities={topOpenOpportunities}
            recentClosedOpportunities={recentClosedOpportunities}
            isWin={isWin}
          />
        ) : (
          <div className="space-y-3">
            <div className="flex items-center justify-between px-1">
              <div>
                <p className="text-sm font-medium text-[var(--foreground)]">Documento executivo</p>
                <p className="text-xs text-[var(--muted-foreground)]">Somente o documento abaixo � renderizado em modo claro para impress�o/PDF.</p>
              </div>
              <div className="hidden items-center gap-2 text-xs text-[var(--muted-foreground)] sm:flex">
                <FileDown className="size-3.5" />
                Exportar PDF preserva o layout A4
              </div>
            </div>
            <div className="overflow-auto rounded-2xl border border-[var(--border)] bg-[var(--muted)]/15 p-4 sm:p-6">
              <div className="mx-auto w-fit origin-top transition-transform" style={{ transform: `scale(${zoomLevel})` }}>
                <div className="report-force-light rounded-sm shadow-[0_20px_60px_-20px_rgba(0,0,0,0.35)]">
                  <ReportPDF
                    reportRef={reportRef}
                    selectedSnapshotId={selectedSnapshotId}
                    snapshots={snapshots}
                    businessStageData={businessStageData}
                    ecosystemData={ecosystemData}
                    stackedChartData={stackedChartData}
                    allUtilities={allUtilities}
                    utilitiesCountData={utilitiesCountData}
                    winLossChunks={winLossChunks}
                    winLossOnlyTotal={winLossOnlyTotal}
                    groupStatsData={groupStatsData}
                    openChunks={openChunks}
                    colors={COLORS}
                    stackColors={STACK_COLORS}
                    winLossColors={WIN_LOSS_COLORS}
                    isWin={isWin}
                    reportMetrics={reportMetrics}
                    priorityData={priorityData}
                    countryData={countryData}
                    evolutionData={evolutionData}
                    topOpenOpportunities={topOpenOpportunities}
                    recentClosedOpportunities={recentClosedOpportunities}
                  />
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </PageTransition>
  );
}
