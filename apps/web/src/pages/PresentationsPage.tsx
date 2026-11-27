import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  Copy,
  FileUp,
  Layers3,
  Link2,
  Loader2,
  Plus,
  Save,
  Sparkles,
  Trash2,
} from "lucide-react";
import { Badge } from "../components/ui/badge";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Textarea } from "../components/ui/textarea";
import { usePages } from "../hooks/usePages";
import { useStoredFiles } from "../hooks/useStoredFiles";
import {
  downloadStoredFile,
  FileStorageApiError,
  uploadStoredFile,
  type StoredFile,
} from "../services/fileStorageApi";
import type { Page, PresentationSlide } from "../types";

const BACKGROUNDS = [
  { id: "aurora", label: "Aurora", value: "linear-gradient(135deg,#0f172a,#4c1d95 55%,#db2777)" },
  { id: "ocean", label: "Oceano", value: "linear-gradient(135deg,#082f49,#0e7490 60%,#22d3ee)" },
  { id: "ember", label: "Brasa", value: "linear-gradient(135deg,#2a0808,#b45309 60%,#fb7185)" },
  { id: "paper", label: "Papel", value: "linear-gradient(135deg,#f8fafc,#e2e8f0)" },
];

function newSlide(): PresentationSlide {
  return {
    id: `slide-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title: "Novo slide",
    body: "Descreva aqui as ideias principais.",
    notes: "",
    layout: "content",
    background: "aurora",
  };
}

function backgroundValue(id: string): string {
  return BACKGROUNDS.find((item) => item.id === id)?.value ?? BACKGROUNDS[0].value;
}

function isDarkBackground(id: string): boolean {
  return id !== "paper";
}

export default function PresentationsPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const requestedId = searchParams.get("id");
  const { pages, loading: pagesLoading, createPage, updatePage } = usePages();
  const { files, loading: filesLoading, error: filesError, refresh } = useStoredFiles("presentation");
  const presentations = useMemo(
    () => pages.filter((page) => page.type === "presentation"),
    [pages],
  );
  const [activeId, setActiveId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [slides, setSlides] = useState<PresentationSlide[]>([newSlide()]);
  const [selected, setSelected] = useState(0);
  const [fileId, setFileId] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const hydrated = useRef(false);
  const uploadRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!pagesLoading && presentations.length > 0 && !activeId) {
      setActiveId(presentations[0].id);
    }
  }, [pagesLoading, presentations, activeId]);

  useEffect(() => {
    if (
      requestedId &&
      !pagesLoading &&
      presentations.some((page) => page.id === requestedId) &&
      activeId !== requestedId
    ) {
      setActiveId(requestedId);
    }
  }, [requestedId, pagesLoading, presentations, activeId]);

  useEffect(() => {
    const active = presentations.find((page) => page.id === activeId);
    if (!active) return;
    hydrated.current = false;
    setTitle(active.title);
    setSlides(active.slides?.length ? active.slides : [newSlide()]);
    setFileId(active.fileId ?? null);
    setSelected(0);
    requestAnimationFrame(() => {
      hydrated.current = true;
    });
  }, [activeId]);

  useEffect(() => {
    if (!activeId || !hydrated.current) return;
    const timer = window.setTimeout(() => {
      void updatePage(activeId, { title, slides, fileId }).catch(() => {
        setStatus("Não foi possível salvar. Tente novamente.");
      });
    }, 700);
    return () => window.clearTimeout(timer);
  }, [activeId, title, slides, fileId, updatePage]);

  const active = presentations.find((page) => page.id === activeId) ?? null;
  const slide = slides[Math.min(selected, slides.length - 1)] ?? newSlide();

  function patchSlide(patch: Partial<PresentationSlide>) {
    setSlides((current) =>
      current.map((item, index) => (index === selected ? { ...item, ...patch } : item)),
    );
  }

  async function handleCreate() {
    setStatus(null);
    const id = await createPage("Nova Apresentação", "presentation");
    if (id) setActiveId(id);
  }

  function moveSlide(index: number, delta: number) {
    const target = index + delta;
    if (target < 0 || target >= slides.length) return;
    setSlides((current) => {
      const next = [...current];
      const [item] = next.splice(index, 1);
      next.splice(target, 0, item);
      return next;
    });
    setSelected(target);
  }

  function duplicateSlide(index: number) {
    setSlides((current) => [
      ...current.slice(0, index + 1),
      { ...current[index], id: `slide-${Date.now()}`, title: `${current[index].title} (cópia)` },
      ...current.slice(index + 1),
    ]);
    setSelected(index + 1);
  }

  async function handleUpload(file: File | undefined) {
    if (!file) return;
    setStatus(null);
    try {
      const stored = await uploadStoredFile(file);
      setFileId(stored.id);
      if (activeId) await updatePage(activeId, { fileId: stored.id, fileKind: stored.kind });
      if (file.type === "text/plain" || file.name.toLowerCase().endsWith(".txt")) {
        const blob = await downloadStoredFile(stored.id);
        const parsed = JSON.parse(await blob.text()) as { title?: string; slides?: PresentationSlide[] };
        if (Array.isArray(parsed.slides) && parsed.slides.length > 0) {
          setSlides(parsed.slides);
          setTitle(parsed.title ?? title);
          setStatus("Conteúdo importado com sucesso.");
        }
      }
      await refresh();
    } catch (cause) {
      setStatus(
        cause instanceof FileStorageApiError ? cause.message : "Não foi possível enviar o arquivo.",
      );
    }
  }

  async function handleOpen(stored: StoredFile) {
    try {
      const blob = await downloadStoredFile(stored.id);
      if (stored.mime === "text/plain" && stored.name.toLowerCase().endsWith(".txt")) {
        const parsed = JSON.parse(await blob.text()) as { title?: string; slides?: PresentationSlide[] };
        if (Array.isArray(parsed.slides)) {
          setSlides(parsed.slides);
          setTitle(parsed.title ?? title);
          setFileId(stored.id);
          setStatus("Conteúdo aberto no editor.");
          return;
        }
      }
      const url = URL.createObjectURL(blob);
      window.open(url, "_blank", "noopener,noreferrer");
      window.setTimeout(() => URL.revokeObjectURL(url), 30000);
    } catch (cause) {
      setStatus(
        cause instanceof FileStorageApiError ? cause.message : "Não foi possível abrir o arquivo.",
      );
    }
  }

  async function handleSaveToFiles() {
    if (!activeId) return;
    setStatus(null);
    try {
      const payload = JSON.stringify({ title, slides }, null, 2);
      const safeName = `${(title || "apresentacao").replace(/[^a-zA-Z0-9_-]+/g, "_")}.txt`;
      const stored = await uploadStoredFile(new File([payload], safeName, { type: "text/plain" }));
      setFileId(stored.id);
      await updatePage(activeId, { title, slides, fileId: stored.id, fileKind: stored.kind });
      await refresh();
      setStatus("Versão salva nos arquivos.");
    } catch (cause) {
      setStatus(
        cause instanceof FileStorageApiError ? cause.message : "Não foi possível salvar a versão.",
      );
    }
  }

  if (pagesLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="animate-spin" size={18} /> Carregando editor...
      </div>
    );
  }

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-[1500px] flex-col gap-6 bg-[radial-gradient(circle_at_top,rgba(99,102,241,0.12),transparent_38%)] px-6 py-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <Layers3 className="text-primary" size={22} />
            <h1 className="text-3xl font-semibold tracking-tight">Apresentações</h1>
            <Badge variant="secondary">Beta</Badge>
          </div>
          <p className="max-w-2xl text-sm text-muted-foreground">
            Crie, edite e vincule apresentações aos seus arquivos. O conteúdo fica salvo automaticamente.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="ghost"
            onClick={() => navigate("/documentos")}
            className="gap-2 rounded-full"
          >
            <ChevronLeft size={16} /> Documentos
          </Button>
          <Button variant="outline" onClick={() => uploadRef.current?.click()}>
            <FileUp size={16} /> Enviar arquivo
          </Button>
          <Button onClick={() => void handleCreate()}>
            <Plus size={16} /> Nova apresentação
          </Button>
          <input
            ref={uploadRef}
            type="file"
            className="hidden"
            accept=".txt,.pdf,.png,.jpg,.jpeg"
            onChange={(event) => void handleUpload(event.target.files?.[0])}
          />
        </div>
      </div>

      {status ? <p className="text-sm text-muted-foreground">{status}</p> : null}

      <div className="grid gap-6 xl:grid-cols-[260px_minmax(0,1fr)_280px]">
        <aside className="rounded-[24px] border border-white/60 bg-card/75 p-3 shadow-[0_18px_60px_-35px_rgba(15,23,42,0.6)] backdrop-blur-xl dark:border-white/10">
          <p className="px-2 pb-3 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
            Suas apresentações
          </p>
          <div className="flex flex-col gap-1">
            {presentations.length === 0 ? (
              <p className="px-2 py-6 text-center text-sm text-muted-foreground">
                Nenhuma apresentação ainda.
              </p>
            ) : (
              presentations.map((page: Page) => (
                <Button
                  key={page.id}
                  type="button"
                  variant={page.id === activeId ? "secondary" : "ghost"}
                  className="h-auto flex-col items-start gap-0.5 py-2"
                  onClick={() => setActiveId(page.id)}
                >
                  <span className="line-clamp-1 text-sm">{page.title}</span>
                  <span className="block text-[11px] font-normal text-muted-foreground">
                    {page.slides?.length ?? 1} slides
                  </span>
                </Button>
              ))
            )}
          </div>
        </aside>

        <section className="flex min-w-0 flex-col gap-4">
          {active ? (
            <>
              <div className="rounded-[24px] border border-white/60 bg-card/75 p-4 shadow-[0_18px_60px_-35px_rgba(15,23,42,0.6)] backdrop-blur-xl dark:border-white/10">
                <Input
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  placeholder="Título da apresentação"
                  className="border-0 bg-transparent text-xl font-semibold shadow-none focus-visible:ring-0"
                  aria-label="Título da apresentação"
                />
                {fileId ? (
                  <p className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
                    <Link2 size={13} /> Vinculada a um arquivo salvo
                  </p>
                ) : null}
              </div>

              <div
                className="relative aspect-video w-full overflow-hidden rounded-[32px] border border-white/60 shadow-[0_30px_90px_-35px_rgba(15,23,42,0.75)] dark:border-white/10"
                style={{ background: backgroundValue(slide.background) }}
              >
                <div className={`flex h-full flex-col justify-center p-10 ${isDarkBackground(slide.background) ? "text-white" : "text-slate-900"}`}>
                  <Input
                    value={slide.title}
                    onChange={(event) => patchSlide({ title: event.target.value })}
                    placeholder="Título do slide"
                    className="h-auto border-0 bg-transparent p-0 text-4xl font-bold shadow-none focus-visible:ring-0 md:text-6xl"
                    aria-label="Título do slide"
                  />
                  <Textarea
                    value={slide.body}
                    onChange={(event) => patchSlide({ body: event.target.value })}
                    placeholder="Conteúdo do slide"
                    className="mt-6 min-h-24 resize-none border-0 bg-transparent p-0 text-lg shadow-none focus-visible:ring-0 md:text-2xl"
                    aria-label="Conteúdo do slide"
                  />
                </div>
                <div className="absolute bottom-4 right-5 flex items-center gap-2 text-xs opacity-70">
                  <Sparkles size={13} /> {selected + 1} / {slides.length}
                </div>
              </div>

              <div className="rounded-[24px] border border-white/60 bg-card/75 p-4 shadow-[0_18px_60px_-35px_rgba(15,23,42,0.6)] backdrop-blur-xl dark:border-white/10">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-sm font-medium">Slides</p>
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="outline" onClick={() => moveSlide(selected, -1)}>
                      <ArrowUp size={14} /> Subir
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => moveSlide(selected, 1)}>
                      <ArrowDown size={14} /> Descer
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => duplicateSlide(selected)}>
                      <Copy size={14} /> Duplicar
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        if (slides.length <= 1) return;
                        setSlides((current) => current.filter((_, index) => index !== selected));
                        setSelected(Math.max(0, selected - 1));
                      }}
                    >
                      <Trash2 size={14} /> Excluir
                    </Button>
                    <Button size="sm" onClick={() => {
                      setSlides((current) => [...current, newSlide()]);
                      setSelected(slides.length);
                    }}>
                      <Plus size={14} /> Slide
                    </Button>
                  </div>
                </div>
                <div className="mt-4 flex gap-3 overflow-x-auto pb-2">
                  {slides.map((item, index) => (
                    <Button
                      key={item.id}
                      type="button"
                      variant="ghost"
                      onClick={() => setSelected(index)}
                      className={`h-20 w-36 shrink-0 overflow-hidden rounded-xl border p-0 text-left ${
                        index === selected ? "ring-2 ring-primary" : "hover:border-primary/50"
                      }`}
                      style={{ background: backgroundValue(item.background) }}
                    >
                      <span className={`block w-full truncate px-2 pt-2 text-xs font-semibold ${isDarkBackground(item.background) ? "text-white" : "text-slate-900"}`}>
                        {index + 1}. {item.title}
                      </span>
                    </Button>
                  ))}
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="rounded-[24px] border border-white/60 bg-card/75 p-4 shadow-[0_18px_60px_-35px_rgba(15,23,42,0.6)] backdrop-blur-xl dark:border-white/10">
                  <p className="mb-3 text-sm font-medium">Aparência</p>
                  <div className="flex flex-wrap gap-2">
                    {BACKGROUNDS.map((item) => (
                      <Button
                        key={item.id}
                        type="button"
                        variant="ghost"
                        onClick={() => patchSlide({ background: item.id })}
                        className={`h-12 w-20 rounded-xl border p-0 ${
                          slide.background === item.id ? "ring-2 ring-primary" : ""
                        }`}
                        style={{ background: item.value }}
                        aria-label={item.label}
                      />
                    ))}
                  </div>
                  <div className="mt-4 flex gap-2">
                    {(["title", "content", "split"] as const).map((layout) => (
                      <Button
                        key={layout}
                        size="sm"
                        variant={slide.layout === layout ? "secondary" : "outline"}
                        onClick={() => patchSlide({ layout })}
                      >
                        {layout === "title" ? "Título" : layout === "content" ? "Conteúdo" : "Split"}
                      </Button>
                    ))}
                  </div>
                </div>
                <div className="rounded-[24px] border border-white/60 bg-card/75 p-4 shadow-[0_18px_60px_-35px_rgba(15,23,42,0.6)] backdrop-blur-xl dark:border-white/10">
                  <p className="mb-3 text-sm font-medium">Notas do slide</p>
                  <Textarea
                    value={slide.notes}
                    onChange={(event) => patchSlide({ notes: event.target.value })}
                    placeholder="Notas apresentadas apenas no editor"
                    className="min-h-32 resize-none"
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <Button onClick={() => void handleSaveToFiles()}>
                  <Save size={16} /> Salvar versão nos arquivos
                </Button>
              </div>
            </>
          ) : (
            <div className="rounded-[28px] border border-dashed border-white/60 bg-card/70 p-16 text-center backdrop-blur-xl dark:border-white/10">
              <Layers3 className="mx-auto mb-4 text-muted-foreground" size={32} />
              <p className="font-medium">Comece uma nova apresentação</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Crie do zero ou envie um arquivo compatível.
              </p>
              <Button className="mt-5" onClick={() => void handleCreate()}>
                <Plus size={16} /> Criar apresentação
              </Button>
            </div>
          )}
        </section>

        <aside className="rounded-[24px] border border-white/60 bg-card/75 p-3 shadow-[0_18px_60px_-35px_rgba(15,23,42,0.6)] backdrop-blur-xl dark:border-white/10">
          <p className="px-2 pb-3 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
            Arquivos vinculáveis
          </p>
          {filesError ? <p className="px-2 text-sm text-destructive">{filesError}</p> : null}
          {filesLoading ? (
            <p className="px-2 py-6 text-center text-sm text-muted-foreground">Carregando...</p>
          ) : files.length === 0 ? (
            <p className="px-2 py-6 text-center text-sm text-muted-foreground">
              Nenhum arquivo enviado.
            </p>
          ) : (
            <div className="flex flex-col gap-2">
              {files.map((file) => (
                <div key={file.id} className="rounded-2xl border border-white/60 bg-background/60 p-3 dark:border-white/10">
                  <p className="truncate text-sm font-medium">{file.name}</p>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    {file.author.name ?? "Autor desconhecido"}
                  </p>
                  <div className="mt-2 flex gap-2">
                    <Button size="sm" variant="outline" onClick={() => void handleOpen(file)}>
                      Abrir
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setFileId(file.id);
                        if (activeId) void updatePage(activeId, { fileId: file.id });
                      }}
                    >
                      Vincular
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
