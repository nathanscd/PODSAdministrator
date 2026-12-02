import React from "react";
import { Filter, RotateCcw, Search } from "lucide-react";
import { FilterOptions, UtilityType, CommunicationType } from "../../types";
import { Card, CardContent, CardHeader, CardTitle } from "../ui/card";
import { Input } from "../ui/input";
import { Button } from "../ui/button";

interface AssetFiltersProps {
  filters: FilterOptions;
  setFilters: (filters: FilterOptions) => void;
  uniqueProjects: string[];
  uniqueResponsaveis: string[];
}

export const AssetFilters: React.FC<AssetFiltersProps> = ({
  filters,
  setFilters,
  uniqueProjects,
  uniqueResponsaveis,
}) => {
  const selectClass =
    "h-9 w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-app)] px-3 text-sm text-[var(--text-primary)] outline-none transition focus:border-[var(--accent-color)] focus:ring-2 focus:ring-[var(--accent-color)]/20";

  return (
    <Card className="border-[var(--border-color)]/70 bg-[var(--card-bg)] lg:sticky lg:top-6">
      <CardHeader className="border-b border-[var(--border-color)]/60 pb-4">
        <CardTitle className="flex items-center gap-2 text-[var(--text-primary)]">
          <Filter className="h-4 w-4 text-[var(--accent-color)]" /> Filtros
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-5 pt-5">
        <Field label="Buscar">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-secondary)]" />
            <Input
              value={filters.searchTerm || ""}
              onChange={(event) =>
                setFilters({ ...filters, searchTerm: event.target.value })
              }
              placeholder="Série, modelo, projeto..."
              className="pl-9"
            />
          </div>
        </Field>

        <Field label="Utility">
          <select
            value={filters.utility || ""}
            onChange={(event) =>
              setFilters({
                ...filters,
                utility: (event.target.value as UtilityType) || undefined,
              })
            }
            className={selectClass}
          >
            <option value="">Todas</option>
            <option value="Água">Água</option>
            <option value="Energia">Energia</option>
            <option value="Gás">Gás</option>
            <option value="Saneamento">Saneamento</option>
            <option value="Telecomunicações">Telecomunicações</option>
          </select>
        </Field>

        <Field label="Comunicação">
          <select
            value={filters.tipoComunicacao || ""}
            onChange={(event) =>
              setFilters({
                ...filters,
                tipoComunicacao:
                  (event.target.value as CommunicationType) || undefined,
              })
            }
            className={selectClass}
          >
            <option value="">Todas</option>
            <option value="NB">NB-IoT</option>
            <option value="3G">3G</option>
            <option value="4G">4G</option>
            <option value="outro">Outro</option>
          </select>
        </Field>

        <Field label="Projeto">
          <select
            value={filters.projeto || ""}
            onChange={(event) =>
              setFilters({
                ...filters,
                projeto: event.target.value || undefined,
              })
            }
            className={selectClass}
          >
            <option value="">Todos</option>
            {uniqueProjects.map((project) => (
              <option key={project} value={project}>
                {project}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Responsável">
          <select
            value={filters.responsavel || ""}
            onChange={(event) =>
              setFilters({
                ...filters,
                responsavel: event.target.value || undefined,
              })
            }
            className={selectClass}
          >
            <option value="">Todos</option>
            {uniqueResponsaveis.map((responsible) => (
              <option key={responsible} value={responsible}>
                {responsible}
              </option>
            ))}
          </select>
        </Field>

        {Object.keys(filters).length > 0 && (
          <Button
            variant="outline"
            size="sm"
            className="w-full"
            onClick={() => setFilters({})}
          >
            <RotateCcw /> Limpar filtros
          </Button>
        )}
      </CardContent>
    </Card>
  );
};

function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-2">
      <label className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
        {label}
      </label>
      {children}
    </div>
  );
}
