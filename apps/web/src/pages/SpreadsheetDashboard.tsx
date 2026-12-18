import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Loader2, Plus, Table } from "lucide-react";
import { Button } from "../components/ui/button";
import { Label } from "../components/ui/label";
import { usePages } from "../hooks/usePages";
import type { Page } from "../types";

const TEMPLATES = [
  { key: "blank", label: "Em branco", color: "", img:"/sheet.png" },
  { key: "pricing", label: "Pricing Model", color: "", img:"/SMC.png" },
  { key: "smc-information", label: "SMC Client Information", color: "", img:"/SMC.png" },
  { key: "zeus-information", label: "Zeus Client Information", color: "", img:"/zeus.png" },
  { key: "bidding", label: "Bidding Solicitation", color: "", img:"/SMC.png" },
  { key: "nda", label: "NDA Template", color: "", img:"/SMC.png" },
  { key: "checklist", label: "Checklist", color: "", img:"/SMC.png" },
];

type Category = "all" | "opportunities" | "templates";

export default function SpreadsheetDashboard() {
  const navigate = useNavigate();
  const { pages, loading: pagesLoading, createPage } = usePages();

  const documents = useMemo(
    () => pages.filter((page) => page.type === "spreadsheet"),
    [pages],
  );

  const [status, setStatus] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  // TODO: filtrar de verdade quando `Page` tiver um campo de categoria/tag.
  const [category, setCategory] = useState<Category>("all");

  function openDocument(id: string) {
    navigate(`/planilhas/${id}`);
  }

  async function handleCreate() {
    setStatus(null);
    setCreating(true);
    try {
      const id = await createPage("Nova Planilha", "spreadsheet");
      if (!id) {
        setStatus("Entre na sua conta para criar planilhas.");
        return;
      }
      openDocument(id);
    } catch {
      setStatus("Não foi possível criar a planilha.");
    } finally {
      setCreating(false);
    }
  }

  const filters: { id: Category; label: string }[] = [
    { id: "all", label: "Tudo" },
    { id: "opportunities", label: "Oportunidades" },
    { id: "templates", label: "Templates" },
  ];

  return (
    <div
      className="mx-auto flex min-h-screen w-full max-w-[1600px] flex-col"
      data-lenis-prevent
    >
      <header className="sticky top-0 z-10 flex w-full flex-col items-center border-b border-[var(--border-color)] bg-[var(--bg-app)]/80 pb-3 pt-4 backdrop-blur">
        <Label className="text-sm text-[var(--muted-foreground)]">Escolha um tipo</Label>
        <div className="mt-3 flex gap-3">
          {filters.map((filter) => (
            <Button
              key={filter.id}
              type="button"
              variant={category === filter.id ? "secondary" : "ghost"}
              size="sm"
              className="text-base"
              onClick={() => setCategory(filter.id)}
              aria-pressed={category === filter.id}
            >
              {filter.label}
            </Button>
          ))}
        </div>
      </header>

      <main className="flex w-full flex-1 flex-col gap-10 px-5 py-8">
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <Label className="text-xl">Básicos</Label>
            <Button
              type="button"
              onClick={() => void handleCreate()}
              disabled={creating}
              className="gap-2"
            >
              {creating ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Plus className="h-4 w-4" />
              )}
              Nova planilha
            </Button>
          </div>

          <div className="flex gap-5 overflow-x-auto pb-2">
            {TEMPLATES.map((template) => (
              <button
                key={template.key}
                type="button"
                
                
                className="flex group shrink-0 cursor-pointer flex-col items-center gap-2 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <div className="h-50 w-70 rounded-md border border-[var(--border-color)] bg-white flex justify-center border border-transparent p-1 px-1 group-hover:border-[var(--accent-color)]"> <img className="rounded-sm" src={template.img} /></div>
                <span className="line-clamp-1 text-sm max-w-70 group-hover:bg-[var(--accent-color)] group-hover:text-white px-2 rounded-xs">{template.label}</span>
              </button>
            ))}
          </div>
        </section>

        <section className="rounded-md bg-[var(--card-bg)] p-5">
          <Label className="text-xl">Suas planilhas</Label>

          <div className="mt-4 flex flex-wrap gap-3">
            {pagesLoading ? (
              <p className="flex items-center gap-2 px-2 py-6 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" /> Carregando planilhas...
              </p>
            ) : documents.length === 0 ? (
              <p className="px-2 py-6 text-sm text-muted-foreground">
                Nenhuma planilha ainda.
              </p>
            ) : (
              documents.map((page: Page) => (
                <button
                  key={page.id}
                  type="button"
                  onClick={() => openDocument(page.id)}
                  className="group flex cursor-pointer flex-col items-center justify-center gap-2"
                >
                  <div className="h-50 w-70 rounded-md border border-[var(--border-color)] bg-white flex justify-center border border-transparent p-1 px-1 group-hover:border-[var(--accent-color)]"> <img src="/sheet.png" /></div>
                  <span className="line-clamp-1 text-sm max-w-70 group-hover:bg-[var(--accent-color)] group-hover:text-white px-2 rounded-xs">{page.title}</span>
                </button>
              ))
            )}
          </div>
        </section>

        {status ? (
          <p className="text-sm text-muted-foreground" role="status">
            {status}
          </p>
        ) : null}
      </main>
    </div>
  );
}