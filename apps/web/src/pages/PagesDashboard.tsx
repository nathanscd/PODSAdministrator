import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FileText, Loader2, Plus, Search, Trash2 } from "lucide-react";
import PageTransition from "../components/PageTransition";
import type { Page, PageType } from "../types";
import { usePages } from "../hooks/usePages";
import { useTitle } from "../hooks/useTitle";
import { useToast } from "../contexts/ToastContext";
import { logAction } from "../utils/systemLogger";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { EmptyState } from "../components/ui/empty-state";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuGroup,
  ContextMenuItem,
  ContextMenuLabel,
  ContextMenuSeparator,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";

const FILTERS = [
  {
    id: "document" as const,
    label: "Anotações",
    singular: "anotação",
    createTitle: "Nova Anotação",
    empty: "Nenhuma anotação ainda.",
  },
  {
    id: "oportunidade" as const,
    label: "Oportunidades",
    singular: "oportunidade",
    createTitle: "Nova Oportunidade",
    empty: "Nenhuma oportunidade ainda.",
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
  const text = page.content?.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  return text ? text.slice(0, 250) : "Anotação sem conteúdo";
}

function isOpportunity(page: Page): boolean {
  return page.linkedOpportunityId != null;
}

function kindOf(page: Page): DocumentKind {
  return isOpportunity(page) ? "oportunidade" : "document";
}

function isNoteLike(page: Page): boolean {
  const type = (page as { type?: string }).type;
  return isOpportunity(page) || type === "document" || type === "oportunidade";
}

function editorPath(page: Page): string {
  return `/page/${page.id}`;
}

function ConfirmDelete({
  onCancel,
  onConfirm,
  disabled,
}: {
  onCancel: () => void;
  onConfirm: () => void;
  disabled?: boolean;
}) {
  return (
    <div className="mt-1 p-2">
      <Label className="text-sm opacity-80">Tem certeza?</Label>
      <p className="mt-1 text-xs">
        Essa ação é <span>irreversível</span>
      </p>
      <div className="mt-2 flex flex-row justify-end gap-1">
        <Button onClick={onCancel} disabled={disabled} variant="ghost" size="xs">
          Cancelar
        </Button>
        <Button
          onClick={onConfirm}
          disabled={disabled}
          variant="destructive"
          size="xs"
        >
          {disabled ? "Deletando..." : "Confirmar"}
        </Button>
      </div>
    </div>
  );
}


function DocumentCard({
  page,
  onOpen,
  onDelete,
}: {
  page: Page;
  onOpen: (page: Page) => void;
  onDelete: (page: Page) => Promise<void>;
}) {
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleConfirmDelete() {
    setDeleting(true);
    setError(null);

    try {
      await onDelete(page);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Não foi possível excluir.",
      );
      setDeleting(false);
    }
  }

  return (
    <div className="group/card flex flex-col items-center gap-2">
      <ContextMenu
        onOpenChange={(open) => {
          if (!open) {
            setConfirming(false);
            setError(null);
            setDeleting(false);
          }
        }}
      >
        <ContextMenuTrigger>
          <button
            type="button"
            onClick={() => onOpen(page)}
            className="mb-10 mr-3 flex cursor-pointer flex-col items-center gap-2"
          >
            <div className="flex h-50 w-70 items-start justify-center overflow-hidden rounded-md border border-[var(--border-color)] bg-white p-1 transition-colors group-hover/card:border-[var(--accent-color)]">
              <div className="relative h-full w-full overflow-hidden">
                <p className="p-5 text-justify text-xs leading-relaxed text-black">
                  {pagePreview(page)}
                </p>

                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-50 bg-gradient-to-t from-white to-transparent" />
              </div>
            </div>

            <span className="line-clamp-1 max-w-70 rounded-xs px-2 text-sm transition-colors group-hover/card:bg-[var(--accent-color)] group-hover/card:text-white">
              {page.title}
            </span>

            <span className="text-[11px] text-[var(--muted-foreground)]">
              {formatDate(page.updatedAt ?? page.createdAt)}
            </span>
          </button>
        </ContextMenuTrigger>

        <ContextMenuContent className="w-52">
          <ContextMenuGroup>
          <ContextMenuLabel className="line-clamp-1">
            {page.title}
          </ContextMenuLabel>

          <ContextMenuSeparator />

          <ContextMenuItem onSelect={() => onOpen(page)}>
            Editar
          </ContextMenuItem>

          <ContextMenuSeparator />

          {!confirming ? (
            <Button
              variant="destructive"
              onClick={(event) => {
                event.preventDefault();
                setConfirming(true);
              }}
              className=""
            >
              <Trash2 className="mr-2 h-4 w-4" />
              Deletar
            </Button>
          ) : (
            <>
              <ConfirmDelete
                disabled={deleting}
                onCancel={() => {
                  setConfirming(false);
                  setError(null);
                }}
                onConfirm={() => void handleConfirmDelete()}
              />

              {error && (
                <p className="px-2 pb-2 text-xs font-medium text-rose-500">
                  {error}
                </p>
              )}
            </>
          )}
          </ContextMenuGroup>
        </ContextMenuContent>
      </ContextMenu>
    </div>
  );
}


export default function DocumentsPage() {
  const { pages, loading, createPage, deletePage } = usePages();
  const { addToast } = useToast();
  const navigate = useNavigate();
  const [activeKind, setActiveKind] = useState<DocumentKind>("document");
  const [query, setQuery] = useState("");
  useTitle("Documentos - PODS Administrator");

  const documents = useMemo(
    () =>
      pages
        .filter(isNoteLike)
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
      documents.reduce(
        (acc, page) => {
          acc[kindOf(page)] += 1;
          return acc;
        },
        { document: 0, oportunidade: 0 } as Record<DocumentKind, number>,
      ),
    [documents],
  );

  const activeFilter = FILTERS.find((filter) => filter.id === activeKind) ?? FILTERS[0];

  const visibleDocuments = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase("pt-BR");
    return documents.filter(
      (page) =>
        kindOf(page) === activeKind &&
        (!normalized || page.title.toLocaleLowerCase("pt-BR").includes(normalized)),
    );
  }, [activeKind, documents, query]);

  async function handleCreate() {
    try {
      const id = await createPage(activeFilter.createTitle, "document" as PageType);
      if (!id) {
        addToast("Entre na sua conta para criar documentos.", "error");
        return;
      }
      void logAction("Criou Documento", activeFilter.createTitle);
      navigate(`/page/${id}`);
    } catch (cause) {
      console.error("Falha ao criar documento", { kind: activeKind, cause });
      const detail = cause instanceof Error ? cause.message : String(cause);
      addToast(`Não foi possível criar o documento: ${detail}`, "error");
    }
  }

  async function handleDelete(page: Page) {
    try {
      await deletePage(page.id);
      logAction("Excluiu Documento", page.id);
      addToast("Documento excluído.", "info");
    } catch {
      addToast("Não foi possível excluir o documento.", "error");
      throw new Error("Não foi possível excluir o documento.");
    }
  }

  return (
    <PageTransition>
      <div
        className="mx-auto flex min-h-screen w-full max-w-[1600px] flex-col"
        data-lenis-prevent
      >
        <header className="sticky top-0 z-10 flex w-full flex-col items-center gap-3 border-b border-[var(--border-color)] bg-[var(--bg-app)]/80 pb-3 pt-4 backdrop-blur">
          <Label className="text-sm text-[var(--muted-foreground)]">Escolha um tipo</Label>

          <div className="flex flex-wrap items-center  gap-3">
            {FILTERS.map(({ id, label }) => (
              <Button
                key={id}
                type="button"
                variant={activeKind === id ? "secondary" : "ghost"}
                size="sm"
                className="gap-2 text-base"
                onClick={() => setActiveKind(id)}
                aria-pressed={activeKind === id}
              >
                {label}
                <span className="rounded-xs bg-foreground/10 px-2 py-0.5 text-[10px] font-semibold">
                  {counts[id]}
                </span>
              </Button>
            ))}
          </div>

          <div className="relative w-full max-w-md px-5">
            <Search className="pointer-events-none absolute left-8 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--muted-foreground)]" />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={`Buscar ${activeFilter.label.toLowerCase()}...`}
              className="h-10 rounded-full border-[var(--border-color)] bg-[var(--card-bg)] pl-9"
              aria-label={`Buscar ${activeFilter.label}`}
            />
          </div>
        </header>

        <main className="flex w-full flex-1 flex-col gap-10 px-5 py-8">
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <Label className="text-xl">{activeFilter.label}</Label>
              <Button type="button" onClick={() => void handleCreate()} className="gap-2">
                <Plus className="h-4 w-4" />
                {activeFilter.createTitle}
              </Button>
            </div>

            {loading ? (
              <p className="flex items-center gap-2 px-2 py-6 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" /> Carregando documentos...
              </p>
            ) : visibleDocuments.length === 0 ? (
              <EmptyState
                icon={<FileText className="h-8 w-8 text-[var(--muted-foreground)]" />}
                title={query ? "Nenhum resultado" : activeFilter.empty}
                description={
                  query
                    ? "Tente outro termo ou limpe a busca."
                    : `Crie uma ${activeFilter.singular} para começar.`
                }
                primaryActionLabel={activeFilter.createTitle}
                onPrimaryAction={() => void handleCreate()}
              />
            ) : (
              <div className="flex flex-wrap items-center">
                {visibleDocuments.map((page) => (
                  <DocumentCard
                    key={page.id}
                    page={page}
                    onOpen={(p) => navigate(editorPath(p))}
                    onDelete={handleDelete}
                  />
                ))}
              </div>
            )}
          </section>
        </main>
      </div>
    </PageTransition>
  );
}