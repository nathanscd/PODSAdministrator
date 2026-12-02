import React from "react";
import { LayoutTemplate, RefreshCw, Search } from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "../ui/card";
import { Input } from "../ui/input";
import { Button } from "../ui/button";
import { Checkbox } from "../ui/checkbox";
import { Badge } from "../ui/badge";

interface ETLConfigProps {
  theme: string;
  setTheme: (value: string) => void;
  sources: { api: boolean; db: boolean; web: boolean; docs: boolean };
  setSources: React.Dispatch<
    React.SetStateAction<{
      api: boolean;
      db: boolean;
      web: boolean;
      docs: boolean;
    }>
  >;
  isRunning: boolean;
  serverStatus: string;
  handleStartETL: () => void;
  buttonDisabled: boolean;
  errorMsg: string;
  status: string;
}

export const ETLConfig: React.FC<ETLConfigProps> = ({
  theme,
  setTheme,
  sources,
  setSources,
  isRunning,
  serverStatus,
  handleStartETL,
  buttonDisabled,
  errorMsg,
  status,
}) => {
  const sourceOptions = [
    {
      id: "api" as const,
      label: "APIs externas",
      description: "Dados públicos e serviços atuais",
    },
    {
      id: "db" as const,
      label: "Base interna",
      description: "Informações disponíveis no sistema",
    },
    {
      id: "web" as const,
      label: "Pesquisa web",
      description: "Notícias e fontes públicas",
    },
    {
      id: "docs" as const,
      label: "Documentos",
      description: "PDF, planilhas e relatórios",
    },
  ];

  return (
    <Card className="border-[var(--border-color)]/70 bg-[var(--card-bg)] shadow-[var(--shadow-subtle)]">
      <CardHeader className="border-b border-[var(--border-color)]/60 pb-4">
        <div className="flex items-center gap-3">
          <div className="flex size-9 items-center justify-center rounded-xl bg-[var(--accent-color)]/10 text-[var(--accent-color)]">
            <LayoutTemplate className="size-4" />
          </div>
          <div>
            <CardTitle className="text-[var(--text-primary)]">
              Configurar pesquisa
            </CardTitle>
            <CardDescription>
              Defina tema e fontes para a pipeline.
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-6 pt-5">
        <div className="space-y-2">
          <label className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
            Tema da pesquisa
          </label>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--text-secondary)]" />
            <Input
              value={theme}
              onChange={(event) => setTheme(event.target.value)}
              onKeyDown={(event) =>
                event.key === "Enter" && !buttonDisabled && handleStartETL()
              }
              placeholder="Ex.: mercado de medidores inteligentes no Brasil"
              disabled={isRunning}
              className="h-10 pl-9"
            />
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <label className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              Fontes
            </label>
            <Badge variant="outline">
              {Object.values(sources).filter(Boolean).length} selecionadas
            </Badge>
          </div>
          <div className="grid gap-2">
            {sourceOptions.map((source) => {
              const checked = sources[source.id];
              return (
                <button
                  key={source.id}
                  type="button"
                  disabled={isRunning}
                  onClick={() =>
                    setSources((current) => ({
                      ...current,
                      [source.id]: !current[source.id],
                    }))
                  }
                  className={`flex w-full items-start gap-3 rounded-xl border p-3 text-left transition-all ${
                    checked
                      ? "border-[var(--accent-color)]/50 bg-[var(--accent-color)]/5"
                      : "border-[var(--border-color)] bg-[var(--bg-app)]/50 hover:border-[var(--accent-color)]/30"
                  } disabled:opacity-50`}
                >
                  <Checkbox checked={checked} className="mt-0.5" />
                  <span>
                    <span className="block text-sm font-medium text-[var(--text-primary)]">
                      {source.label}
                    </span>
                    <span className="mt-0.5 block text-xs text-[var(--text-secondary)]">
                      {source.description}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <Button
          onClick={handleStartETL}
          disabled={buttonDisabled}
          size="lg"
          className="w-full rounded-xl"
        >
          <RefreshCw className={isRunning ? "animate-spin" : ""} />
          {serverStatus === "waking"
            ? "Acordando servidor…"
            : isRunning
              ? "Processando pesquisa"
              : "Gerar relatório ETL"}
        </Button>
        {status === "error" && (
          <p className="text-center text-xs text-[var(--danger-color,#dc2626)]">
            {errorMsg}
          </p>
        )}
      </CardContent>
    </Card>
  );
};
