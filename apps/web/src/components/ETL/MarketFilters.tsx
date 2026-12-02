import { useEffect, useState } from "react";
import { BadgeCheck, RotateCcw, Search, SlidersHorizontal } from "lucide-react";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Badge } from "../ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select";
import type { FeedFilters } from "../../hooks/useMarketFeed";

interface MarketFiltersProps {
  filters: FeedFilters;
  updateFilter: <K extends keyof FeedFilters>(key: K, value: FeedFilters[K]) => void;
  resetFilters: () => void;
  newsTotal: number;
  tendersTotal: number;
}

const fromSelect = (value: string) => value === "all" ? "" : value;
const toSelect = (value: string) => value || "all";

const SOURCES = ["ANEEL", "MME", "ONS", "CCEE", "EPE", "CanalEnergia", "MegaWhat"];
const CATEGORIES = [
  "Medição inteligente",
  "Distribuição",
  "Regulação",
  "Licitações",
  "Tecnologia",
  "Geração",
  "Transmissão",
  "Energia",
];
const UF_LIST = [
  "AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA", "MT", "MS", "MG",
  "PA", "PB", "PR", "PE", "PI", "RJ", "RN", "RS", "RO", "RR", "SC", "SP", "SE", "TO",
];
const RELEVANCE_LEVELS = [
  { value: "0", label: "Todas" },
  { value: "25", label: "25+" },
  { value: "50", label: "50+" },
  { value: "75", label: "75+" },
];

export function MarketFilters({ filters, updateFilter, resetFilters, newsTotal, tendersTotal }: MarketFiltersProps) {
  const [query, setQuery] = useState(filters.query);

  useEffect(() => setQuery(filters.query), [filters.query]);

  useEffect(() => {
    const timeout = setTimeout(() => {
      if (query !== filters.query) updateFilter("query", query.trim());
    }, 350);
    return () => clearTimeout(timeout);
  }, [query, filters.query, updateFilter]);

  return (
    <div className="space-y-4 rounded-2xl border border-[var(--border-color)] bg-[var(--card-bg)] p-4 md:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="size-4 text-[var(--accent-color)]" />
          <span className="text-sm font-semibold text-[var(--text-primary)]">Filtros avançados</span>
          <Badge variant="outline">{newsTotal + tendersTotal} resultados</Badge>
        </div>
        <Button variant="ghost" size="sm" onClick={resetFilters}>
          <RotateCcw /> Limpar filtros
        </Button>
      </div>

      <div className="grid gap-3 lg:grid-cols-[minmax(0,1.5fr)_minmax(160px,.5fr)_minmax(160px,.5fr)]">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--text-secondary)]" />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Buscar tema, empresa, órgão ou palavra-chave"
            className="h-10 pl-9"
          />
        </div>

        <Select value={filters.sort} onValueChange={(value) => updateFilter("sort", value as FeedFilters["sort"])}>
          <SelectTrigger className="w-full">
            <SelectValue placeholder="Ordenar" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="relevance">Mais relevantes</SelectItem>
            <SelectItem value="recent">Mais recentes</SelectItem>
          </SelectContent>
        </Select>

        <Select
          value={String(filters.minRelevance)}
          onValueChange={(value) => updateFilter("minRelevance", Number(value ?? 0))}
        >
          <SelectTrigger className="w-full">
            <SelectValue placeholder="Relevância" />
          </SelectTrigger>
          <SelectContent>
            {RELEVANCE_LEVELS.map((level) => (
              <SelectItem key={level.value} value={level.value}>
                Relevância {level.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        <FilterField label="Fonte das notícias">
          <Select value={toSelect(filters.source)} onValueChange={(value) => updateFilter("source", fromSelect(String(value ?? "all")))}>
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Todas as fontes" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas as fontes</SelectItem>
              {SOURCES.map((source) => (
                <SelectItem key={source} value={source}>{source}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FilterField>

        <FilterField label="Categoria">
          <Select value={toSelect(filters.category)} onValueChange={(value) => updateFilter("category", fromSelect(String(value ?? "all")))}>
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Todas as categorias" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas as categorias</SelectItem>
              {CATEGORIES.map((category) => (
                <SelectItem key={category} value={category}>{category}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FilterField>

        <FilterField label="UF das licitações">
          <Select value={toSelect(filters.state)} onValueChange={(value) => updateFilter("state", fromSelect(String(value ?? "all")))}>
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Todas as UFs" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas as UFs</SelectItem>
              {UF_LIST.map((state) => (
                <SelectItem key={state} value={state}>{state}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FilterField>
      </div>

      <div className="flex items-center gap-2 rounded-xl border border-[var(--accent-color)]/15 bg-[var(--accent-color)]/5 px-3 py-2 text-xs text-[var(--text-secondary)]">
        <BadgeCheck className="size-4 shrink-0 text-[var(--accent-color)]" />
        As licitações são filtradas automaticamente para o portfólio da Eletra Energy Solutions.
      </div>
    </div>
  );
}

function FilterField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <span className="text-[11px] font-medium uppercase tracking-wide text-[var(--text-secondary)]">
        {label}
      </span>
      {children}
    </div>
  );
}
