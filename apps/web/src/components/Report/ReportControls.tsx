import React from 'react';
import { FileDown, Printer, RefreshCw } from 'lucide-react';
import { Button } from '../ui/button';
import { Card, CardContent } from '../ui/card';
import { ReportFilters } from './ReportFilters';

interface ReportControlsProps {
  filterOptions: Record<string, { label: string; value: string }[]>;
  activeFilters: Record<string, string>;
  onFilterChange: (key: string, value: string) => void;
  onFilterReset: () => void;
  onExportPDF?: () => void;
  isExporting?: boolean;
}

export const ReportControls: React.FC<ReportControlsProps> = ({
  filterOptions,
  activeFilters,
  onFilterChange,
  onFilterReset,
  onExportPDF,
  isExporting = false,
}) => {
  return (
    <Card className="border-[var(--border)] bg-[var(--card)] shadow-[var(--shadow-subtle)]">
      <CardContent className="p-4">
        <ReportFilters
          filterOptions={filterOptions}
          activeFilters={activeFilters}
          onFilterChange={onFilterChange}
          onFilterReset={onFilterReset}
        />

        {/* Print and export controls */}
        <div className="mt-4 flex items-center gap-2">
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
