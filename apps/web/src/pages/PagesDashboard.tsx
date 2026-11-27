import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { usePages } from "../hooks/usePages";
import { useAuth } from "../contexts/AuthContext";
import { useToast } from "../contexts/ToastContext";
import { useTitle } from "../hooks/useTitle";
import { logAction } from "../utils/systemLogger";
import { fromStoredSpreadsheet } from "../utils/spreadsheet";
import {
  FileSpreadsheet,
  FileText,
  Globe,
  Loader2,
  Plus,
  Presentation,
  Search,
  Trash2,
} from "lucide-react";
import PageTransition from "../components/PageTransition";
import type { Page, PageType } from "../types";
import { PageHero } from "../components/ui/page-hero";
import { Button } from "../components/ui/button";
import { ButtonGroup } from "../components/ui/button-group";
import { Input } from "../components/ui/input";
import { EmptyState } from "../components/ui/empty-state";
import { StatusBadge } from "../components/ui/status-badge";

const FILTERS = [
  {
    id: "document" as const,
    label: "Anotações",
    singular: "anotação",
    createTitle: "Nova Anotação",
    icon: FileText,
    empty: "Nenhuma anotação ainda.",
  },
  {
    id: "presentation" as const,
    label: "Apresentações",
    singular: "apresentação",
    createTitle: "Nova Apresentação",
    icon: Presentation,
    empty: "Nenhuma apresentação ainda.",
  },
  {
    id: "spreadsheet" as const,
    label: "Planilhas",
    singular: "planilha",
    createTitle: "Nova Planilha",
    icon: FileSpreadsheet,
    empty: "Nenhuma planilha ainda.",
  },
];

type DocumentKind = (typeof FILTERS)[number]["id"];

function formatDate(value: unknown): string {
  const date =
    value && typeof value === "object" && "toDate" in value
      ? (value as { toDate: () => Date }).toDate()
      : value && typeof value === "object" && "seconds" in value
        ? new Date(Number((value as { seconds: number }).seconds) * 1000)
        : value instanceof Date
          ? value
          : null;
  return date ? date.toLocaleDateString("pt-BR") : "Sem data";
}

function pagePreview(page: Page): string {
  if (page.type === "presentation") {
    return `${page.slides?.length ?? 1} ${page.slides?.length === 1 ? "slide" : "slides"}`;
  }
  if (page.type === "spreadsheet") {
    const sheet = fromStoredSpreadsheet(page.sheet);
    const rows = sheet?.rows.length ?? 8;
    const columns = sheet?.rows[0]?.length ?? 6;
    return `${rows} linhas × ${columns} colunas`;
  }
  const text = page.content?.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  return text ? text.slice(0, 96) : "Anotação sem conteúdo";
}

function editorPath(page: Page): string {
  if (page.type === "presentation") return `/apresentacoes?id=${page.id}`;
  if (page.type === "spreadsheet") return `/planilhas?id=${page.id}`;
  return `/page/${page.id}`;
}

export default function DocumentsPage() {
  const { pages, loading, createPage, deletePage } = usePages();
  const { isAdmin } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();
  const [activeKind, setActiveKind] = useState<DocumentKind>("document");
  const [query, setQuery] = useState("");
  useTitle("Documentos - PODS Administrator");

  const documents = useMemo(
    () =>
      pages
        .filter((page): page is Page => ["document", "presentation", "spreadsheet"].includes(page.type))
        .sort((a, b) => {
          const time = (value: unknown) =>
            value && typeof value === "object" && "seconds" in value
              ? Number((value as { seconds: number }).seconds)
              : 0;
          return time(b.updatedAt ?? b.createdAt) - time(a.updatedAt ?? a.createdAt);
        }),
    [pages],
  );

  const counts = useMemo(
    () =>
      FILTERS.reduce(
        (result, filter) => ({
          ...result,
          [filter.id]: documents.filter((page) => page.type === filter.id).length,
        }),
        {} as Record<DocumentKind, number>,
      ),
    [documents],
  );

  const visibleDocuments = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase("pt-BR");
    return documents.filter(
      (page) =>
        page.type === activeKind &&
        (!normalized || page.title.toLocaleLowerCase("pt-BR").includes(normalized)),
    );
  }, [activeKind, documents, query]);

  const activeFilter = FILTERS.find((filter) => filter.id === activeKind) ?? FILTERS[0];
  const EmptyIcon = activeFilter.icon;

  async function handleCreate() {
    try {
      const id = await createPage(activeFilter.createTitle, activeKind as PageType);
      if (!id) {
        addToast("Entre na sua conta para criar documentos.", "error");
        return;
      }
      void logAction("Criou Documento", activeFilter.createTitle);
      navigate(
        activeKind === "presentation"
          ? `/apresentacoes?id=${id}`
          : activeKind === "spreadsheet"
            ? `/planilhas?id=${id}`
            : `/page/${id}`,
      );
    } catch (cause) {
      console.error("Falha ao criar documento", { kind: activeKind, cause });
      const detail = cause instanceof Error ? cause.message : String(cause);
      addToast(`Não foi possível criar o documento: ${detail}`, "error");
    }
  }

  async function handleDelete(event: React.MouseEvent, page: Page) {
    event.stopPropagation();
    if (!window.confirm(`Excluir "${page.title}"?`)) return;
    try {
      await deletePage(page.id);
      logAction("Excluiu Documento", page.id);
      addToast("Documento excluído.", "info");
    } catch {
      addToast("Não foi possível excluir o documento.", "error");
    }
  }

  return (
    <PageTransition>
      <div className="min-h-screen bg-[var(--bg-app)] px-6 py-10 md:px-10">
        <div className="mx-auto w-full max-w-[1400px] space-y-7">
          <PageHero
            title="Documentos"
            description={`Um único lugar para anotações, apresentações e planilhas.${isAdmin ? " (administrador)" : ""}`}
            icon={<FileText className="h-6 w-6 text-[var(--primary)]" />}
            actions={
              <Button onClick={() => void handleCreate()} className="gap-2 rounded-full px-5">
                <Plus className="h-4 w-4" />
                {activeFilter.createTitle}
              </Button>
            }
          />

          <div className="flex flex-col gap-4 rounded-[28px] border border-white/60 bg-card/70 p-4 shadow-[0_18px_60px_-30px_rgba(15,23,42,0.5)] backdrop-blur-xl dark:border-white/10 md:flex-row md:items-center md:justify-between">
            <ButtonGroup
              aria-label="Tipo de documento"
              className="w-full rounded-2xl border border-[var(--border)] bg-[var(--bg-app)]/60 p-1.5 md:w-auto"
            >
              {FILTERS.map(({ id, label, icon: Icon }) => (
                <Button
                  key={id}
                  type="button"
                  variant={activeKind === id ? "default" : "ghost"}
                  size="sm"
                  onClick={() => setActiveKind(id)}
                  aria-pressed={activeKind === id}
                  className="flex-1 gap-2 rounded-xl px-4 md:flex-none"
                >
                  <Icon className="h-4 w-4" />
                  {label}
                  <span className="rounded-full bg-foreground/10 px-2 py-0.5 text-[10px] font-semibold">
                    {counts[id] ?? 0}
                  </span>
                </Button>
              ))}
            </ButtonGroup>

            <div className="relative w-full md:w-80">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted-foreground)]" />
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={`Buscar ${activeFilter.label.toLowerCase()}...`}
                className="h-10 rounded-2xl border-[var(--border)] bg-[var(--bg-app)]/70 pl-9"
                aria-label={`Buscar ${activeFilter.label}`}
              />
            </div>
          </div>

          {loading ? (
            <div className="flex min-h-[40vh] items-center justify-center gap-2 text-sm text-[var(--muted-foreground)]">
              <Loader2 className="h-4 w-4 animate-spin" /> Carregando documentos...
            </div>
          ) : visibleDocuments.length > 0 ? (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
              {visibleDocuments.map((page) => {
                const Icon = activeFilter.icon;
                return (
                  <article
                    key={page.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => navigate(editorPath(page))}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") navigate(editorPath(page));
                    }}
                    className="group relative flex min-h-[220px] cursor-pointer flex-col overflow-hidden rounded-[28px] border border-white/60 bg-card/80 p-6 shadow-[0_18px_60px_-30px_rgba(15,23,42,0.55)] backdrop-blur-xl transition-all duration-300 hover:-translate-y-1 hover:border-[var(--primary)]/30 hover:shadow-[0_28px_70px_-28px_rgba(15,23,42,0.65)] dark:border-white/10"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[var(--primary)]/20 to-[var(--primary)]/5 text-[var(--primary)] ring-1 ring-inset ring-white/40">
                        <Icon className="h-5 w-5" />
                      </span>
                      <button
                        type="button"
                        onClick={(event) => void handleDelete(event, page)}
                        className="rounded-full bg-rose-500/10 p-2 text-rose-500 opacity-0 transition-all hover:bg-rose-500 hover:text-white group-hover:opacity-100"
                        aria-label={`Excluir ${page.title}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="my-auto space-y-2">
                      <h3 className="line-clamp-2 text-lg font-semibold tracking-tight text-[var(--foreground)]">
                        {page.title}
                      </h3>
                      <p className="line-clamp-2 text-sm text-[var(--muted-foreground)]">
                        {pagePreview(page)}
                      </p>
                    </div>

                    <div className="flex items-center justify-between border-t border-[var(--border)] pt-4 text-[11px] font-medium text-[var(--muted-foreground)]">
                      <span>{formatDate(page.updatedAt ?? page.createdAt)}</span>
                      <div className="flex items-center gap-2">
                        {page.isPublic && <Globe className="h-3.5 w-3.5" aria-label="Público" />}
                        {page.linkedOpportunityId && (
                          <StatusBadge status="info" label="Vinculado" dot={false} />
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <EmptyState
              icon={<EmptyIcon className="h-8 w-8 text-[var(--muted-foreground)]" />}
              title={query ? "Nenhum resultado" : activeFilter.empty}
              description={
                query
                  ? "Tente outro termo ou limpe a busca."
                  : `Crie uma ${activeFilter.singular} para começar.`
              }
              primaryActionLabel={activeFilter.createTitle}
              onPrimaryAction={() => void handleCreate()}
            />
          )}
        </div>
      </div>
    </PageTransition>
  );
}
