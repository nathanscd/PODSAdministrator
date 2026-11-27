import React from 'react';
import { Link } from 'react-router-dom';
import { BarChart3, Camera, ChevronLeft, FileDown, History, Loader2, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import { MonthlySnapshot } from '../../types';
import { Button } from '../ui/button';
import { Card, CardContent } from '../ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';

interface ReportControlsProps {
  viewMode: 'report' | 'overview';
  setViewMode: (mode: 'report' | 'overview') => void;
  selectedSnapshotId: string;
  setSelectedSnapshotId: (id: string) => void;
  snapshots: MonthlySnapshot[];
  zoomLevel: number;
  handleZoomIn: () => void;
  handleZoomOut: () => void;
  handleResetZoom: () => void;
  handleCreateSnapshot: () => void;
  handleExportPDF: () => void;
  isExporting: boolean;
}

export const ReportControls: React.FC<ReportControlsProps> = ({
  viewMode,
  setViewMode,
  selectedSnapshotId,
  setSelectedSnapshotId,
  snapshots,
  zoomLevel,
  handleZoomIn,
  handleZoomOut,
  handleResetZoom,
  handleCreateSnapshot,
  handleExportPDF,
  isExporting,
}) => {
  return (
    <Card className="border-[var(--border)] bg-[var(--card)] shadow-[var(--shadow-subtle)]">
      <CardContent className="flex flex-col gap-4 p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="min-w-[240px]">
            <p className="mb-1 text-xs font-medium text-[var(--muted-foreground)]">Período / Snapshot</p>
            <Select value={selectedSnapshotId} onValueChange={setSelectedSnapshotId}>
              <SelectTrigger className="w-full bg-[var(--background)]">
                <SelectValue placeholder="Selecionar período" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="live">Dados atuais</SelectItem>
                {snapshots.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    Snapshot {String(s.month).padStart(2, '0')}/{s.year}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--muted)]/30 p-1">
            <Button
              variant={viewMode === 'overview' ? 'default' : 'ghost'}
              size="sm"
              onClick={() => setViewMode('overview')}
              className={viewMode !== 'overview' ? 'text-[var(--muted-foreground)]' : ''}
            >
              <BarChart3 data-icon="inline-start" />
              Visão geral
            </Button>
            <Button
              variant={viewMode === 'report' ? 'default' : 'ghost'}
              size="sm"
              onClick={() => setViewMode('report')}
              className={viewMode !== 'report' ? 'text-[var(--muted-foreground)]' : ''}
            >
              <History data-icon="inline-start" />
              Documento
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {viewMode === 'report' && (
            <div className="mr-1 flex items-center gap-1 rounded-xl border border-[var(--border)] bg-[var(--background)] p-1">
              <Button variant="ghost" size="icon-sm" onClick={handleZoomOut} aria-label="Diminuir zoom">
                <ZoomOut />
              </Button>
              <span className="min-w-14 text-center text-xs font-medium tabular-nums text-[var(--muted-foreground)]">
                {Math.round(zoomLevel * 100)}%
              </span>
              <Button variant="ghost" size="icon-sm" onClick={handleZoomIn} aria-label="Aumentar zoom">
                <ZoomIn />
              </Button>
              <Button variant="ghost" size="icon-sm" onClick={handleResetZoom} aria-label="Resetar zoom">
                <RotateCcw />
              </Button>
            </div>
          )}

          <Button variant="outline" asChild>
            <Link to="/reports">
              <ChevronLeft data-icon="inline-start" />
              Reports
            </Link>
          </Button>

          {selectedSnapshotId === 'live' && (
            <Button variant="secondary" onClick={handleCreateSnapshot}>
              <Camera data-icon="inline-start" />
              Criar snapshot
            </Button>
          )}

          <Button onClick={handleExportPDF} disabled={isExporting}>
            {isExporting ? <Loader2 className="animate-spin" data-icon="inline-start" /> : <FileDown data-icon="inline-start" />}
            {isExporting ? 'Exportando...' : 'Exportar PDF'}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
};
