import React from 'react';
import { FileDown, Printer, RefreshCw } from 'lucide-react';
import { Button } from '../ui/button';
import { Card, CardContent } from '../ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';

interface ReportControlsProps {
  filterOptions: Record<string, { label: string; value: string }[]>;
  activeFilters: Record<string, string>;
  onFilterChange: (key: string, value: string) => void;
  onFilterReset: () => void;
  onExportPDF?: () => void;
  isExporting?: boolean;
}

const FILTER_LABELS: Record<string, string> = {
  product: 'Produto',
  ecosystem: 'Ecossistema',
  utility: 'Utilidade',
  country: 'País',
  kam: 'KAM',
  technicalSalesGroup: 'Equipe Técnica',
};

export const ReportControls: React.FC<ReportControlsProps> = ({
  filterOptions,
  activeFilters,
  onFilterChange,
  onFilterReset,
  onExportPDF,
  isExporting = false,
}) => {
  const activeFilterEntries = Object.entries(activeFilters).filter(([, v]) => v !== 'all');

  const filterKeys = ['product', 'ecosystem', 'utility', 'country', 'kam', 'technicalSalesGroup'];

  return (
    <Card className="border-[var(--border)] bg-[var(--card)] shadow-[var(--shadow-subtle)]">
      <CardContent className="p-4">
        {/* Filter Selects */}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 mb-4">
          {filterKeys.map((key) => {
            const options = filterOptions[key] || [];
            const value = activeFilters[key] || 'all';
            const label = FILTER_LABELS[key];
            return (
              <Select
                key={key}
                value={value}
                onValueChange={(v) => onFilterChange(key, v ?? '')}
              >
                <SelectTrigger className="w-full bg-[var(--background)]">
                  <SelectValue placeholder={label} />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos</SelectItem>
                  {options.map((o) => (
                    <SelectItem key={o.value} value={o.value}>
                      {o.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            );
          })}
        </div>

        {/* Active filter chips */}
        {activeFilterEntries.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-4">
            <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--muted-foreground)] mb-1">
              Filtros ativos
            </p>
            {activeFilterEntries.map(([key, value]) => (
              <span
                key={key}
                className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[var(--muted)]/20 text-[10px] border border-[var(--border)]/30"
              >
                <span className="font-semibold text-[var(--muted-foreground)]">{FILTER_LABELS[key]}</span>:{" "}
                <span className="text-[var(--foreground)]">{value}</span>
                <button
                  onClick={(e) => {
                    e.preventDefault();
                    onFilterChange(key, 'all');
                  }}
                  className="ml-1 p-0.5 rounded hover:bg-[var(--muted)]/30 text-[var(--muted-foreground)]"
                >
                  ×
                </button>
              </span>
            ))}
            <button
              onClick={onFilterReset}
              className="ml-2 text-xs text-[var(--muted-foreground)] hover:text-[var(--foreground)] underline"
            >
              Limpar filtros
            </button>
          </div>
        )}

        {/* Print and export controls */}
        <div className="flex items-center gap-2">
          <Button
            variant="default"
            onClick={() => window.print()}
            className="flex items-center gap-2"
          >
            <Printer className="size-4" /> Imprimir PDF
          </Button>
          {onExportPDF && (
            <Button
              variant="outline"
              onClick={onExportPDF}
              disabled={isExporting}
              className="flex items-center gap-2"
            >
              {isExporting ? <RefreshCw className="size-4 animate-spin" /> : <FileDown className="size-4" />}
              {isExporting ? 'Exportando...' : 'Exportar PDF'}
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
};
