import { useEffect, useState } from "react";
import { Info, RotateCcw, Search, SlidersHorizontal } from "lucide-react";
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
    <div className="space-y-4 rounded-3xl border border-[var(--border-color)] bg-[var(--card-bg)] p-5 shadow-[0_20px_50px_-30px_rgba(15,23,42,0.15)] md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-color)] pb-4">
        <div className="flex items-center gap-2.5">
          <div className="flex size-8 items-center justify-center rounded-xl bg-[var(--accent-color)]/10 text-[var(--accent-color)]">
            <SlidersHorizontal className="size-4" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-[var(--text-primary)]">Filtros avançados</h3>
            <p className="text-xs text-[var(--text-secondary)]">Refine notícias e licitações em tempo real</p>
          </div>
          <Badge variant="outline" className="ml-2">{newsTotal + tendersTotal} resultados</Badge>
        </div>
        <Button variant="ghost" size="sm" onClick={resetFilters} className="text-xs">
          <RotateCcw className="size-3.5" /> Limpar filtros
        </Button>
      </div>

      <div className="grid gap-3.5 lg:grid-cols-[mingraph(0,1.5fr)_minmax(180px,1fr)_minmax(160px,1fr)]">
        <div className="relative">
          <Search className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-[var(--text-secondary)]" />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Buscar tema, empresa, órgão ou palavra-chave..."
            className="h-11 rounded-xl pl-10 text-sm"
          />
        </div>

        <Select value={filters.sort} onValueChange={(value) => updateFilter("sort", (value || "relevance") as FeedFilters["sort"])}>
          <SelectTrigger className="h-11 w-full rounded-xl">
            <SelectValue placeholder="Ordenar por" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="relevance">Mais relevantes</SelectItem>
            <SelectItem value="recent">Mais recentes</SelectItem>
          </SelectContent>
        </Select>

        <Select
          value={String(filters.minRelevance || "0")}
          onValueChange={(value) => updateFilter("minRelevance", Number(value ?? 0))}
        >
          <SelectTrigger className="h-11 w-full rounded-xl">
            <SelectValue placeholder="Relevância mínima" />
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

      <div className="grid gap-3.5 md:grid-cols-3">
        <FilterField label="Fonte das notícias">
          <Select value={filters.source || "all"} onValueChange={(value) => updateFilter("source", !value || value === "all" ? "" : value)}>
            <SelectTrigger className="h-10 w-full rounded-xl">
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

        <FilterField label="Categoria da notícia">
          <Select value={filters.category || "all"} onValueChange={(value) => updateFilter("category", !value || value === "all" ? "" : value)}>
            <SelectTrigger className="h-10 w-full rounded-xl">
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
          <Select value={filters.state || "all"} onValueChange={(value) => updateFilter("state", !value || value === "all" ? "" : value)}>
            <SelectTrigger className="h-10 w-full rounded-xl">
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

      <div className="flex items-center gap-3 rounded-2xl border border-[var(--border-color)] bg-[var(--bg-app)]/50 px-4 py-3 text-xs text-[var(--text-secondary)]">
        <div className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-color)]/10 text-[var(--accent-color)]">
          <Info className="size-4" />
        </div>
        <p>
          As licitações públicas são filtradas e classificadas automaticamente para o portfólio de medidores e sistemas AMI/AMR da <strong className="font-semibold text-[var(--text-primary)]">Eletra Energy Solutions</strong>.
        </p>
      </div>
    </div>
  );
}

function FilterField({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <span className="text-xs font-semibold tracking-wide text-[var(--text-secondary)]">
        {label}
      </span>
      {children}
    </div>
  );
}
