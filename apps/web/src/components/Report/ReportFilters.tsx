import React from "react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select";
import { Button } from "../ui/button";

interface ReportFiltersProps {
  filterOptions: Record<string, { label: string; value: string }[]>;
  activeFilters: Record<string, string>;
  onFilterChange: (key: string, value: string) => void;
  onFilterReset: () => void;
}

const FILTER_LABELS: Record<string, string> = {
  product: "Produto",
  ecosystem: "Ecossistema",
  utility: "Utilidade",
  country: "País",
  kam: "KAM",
  technicalSalesGroup: "Equipe Técnica",
};

const FILTER_KEYS: string[] = [
  "product",
  "ecosystem",
  "utility",
  "country",
  "kam",
  "technicalSalesGroup",
];

export const ReportFilters: React.FC<ReportFiltersProps> = ({
  filterOptions,
  activeFilters,
  onFilterChange,
  onFilterReset,
}) => {
  const activeFilterEntries = Object.entries(activeFilters).filter(
    ([, v]) => v !== "all",
  );

  return (
    <div className="space-y-3">
      {/* Filter Selects */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {FILTER_KEYS.map((key) => {
          const options = filterOptions[key] || [];
          const value = activeFilters[key] || "all";
          const label = FILTER_LABELS[key];
          return (
            <Select
              key={key}
              value={value}
              onValueChange={(v) => onFilterChange(key, v ?? "")}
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

      {/* Active filter chips + reset */}
      {activeFilterEntries.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--muted-foreground)]">
            Filtros ativos
          </p>
          {activeFilterEntries.map(([key, value]) => (
            <span
              key={key}
              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-[var(--muted)]/20 text-[10px] border border-[var(--border)]/30"
            >
              <span className="font-semibold text-[var(--muted-foreground)]">
                {FILTER_LABELS[key]}
              </span>
              : <span className="text-[var(--foreground)]">{value}</span>
              <button
                onClick={(e) => {
                  e.preventDefault();
                  onFilterChange(key, "all");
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
    </div>
  );
};
