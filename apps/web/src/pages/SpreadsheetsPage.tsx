import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import * as XLSX from "xlsx";
import {
  ChevronLeft,
  Columns3,
  Download,
  FileSpreadsheet,
  FileUp,
  Link2,
  Loader2,
  Plus,
  Rows3,
  Save,
  Trash2,
} from "lucide-react";
import { Badge } from "../components/ui/badge";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../components/ui/table";
import { usePages } from "../hooks/usePages";
import { useStoredFiles } from "../hooks/useStoredFiles";
import {
  downloadStoredFile,
  FileStorageApiError,
  uploadStoredFile,
  type StoredFile,
} from "../services/fileStorageApi";
import type { Page, SpreadsheetDocument } from "../types";
import {
  createEmptySpreadsheet,
  fromStoredSpreadsheet,
  toStoredSpreadsheet,
} from "../utils/spreadsheet";

const MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

function columnLabel(index: number): string {
  let value = "";
  let current = index + 1;
  while (current > 0) {
    const remainder = (current - 1) % 26;
    value = String.fromCharCode(65 + remainder) + value;
    current = Math.floor((current - 1) / 26);
  }
  return value;
}

export default function SpreadsheetsPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const requestedId = searchParams.get("id");
  const { pages, loading: pagesLoading, createPage, updatePage } = usePages();
  const { files, loading: filesLoading, error: filesError, refresh } = useStoredFiles("spreadsheet");
  const documents = useMemo(
    () => pages.filter((page) => page.type === "spreadsheet"),
    [pages],
  );
  const [activeId, setActiveId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [sheet, setSheet] = useState<SpreadsheetDocument>(createEmptySpreadsheet);
  const [fileId, setFileId] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const hydrated = useRef(false);
  const uploadRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!pagesLoading && documents.length > 0 && !activeId) setActiveId(documents[0].id);
  }, [pagesLoading, documents, activeId]);

  useEffect(() => {
    if (
      requestedId &&
      !pagesLoading &&
      documents.some((page) => page.id === requestedId) &&
      activeId !== requestedId
    ) {
      setActiveId(requestedId);
    }
  }, [requestedId, pagesLoading, documents, activeId]);

  useEffect(() => {
    const active = documents.find((page) => page.id === activeId);
    if (!active) return;
    hydrated.current = false;
    setTitle(active.title);
    setSheet(fromStoredSpreadsheet(active.sheet) ?? createEmptySpreadsheet());
    setFileId(active.fileId ?? null);
    requestAnimationFrame(() => {
      hydrated.current = true;
    });
  }, [activeId]);

  useEffect(() => {
    if (!activeId || !hydrated.current) return;
    const timer = window.setTimeout(() => {
      void updatePage(activeId, {
        title,
        sheet: toStoredSpreadsheet(sheet),
        fileId,
      }).catch(() => {
        setStatus("Não foi possível salvar. Tente novamente.");
      });
    }, 700);
    return () => window.clearTimeout(timer);
  }, [activeId, title, sheet, fileId, updatePage]);

  const active = documents.find((page) => page.id === activeId) ?? null;
  const columnCount = sheet.rows[0]?.length ?? 0;

  function setCell(row: number, column: number, value: string) {
    setSheet((current) => ({
      ...current,
      rows: current.rows.map((items, rowIndex) =>
        rowIndex === row
          ? items.map((item, columnIndex) => (columnIndex === column ? value : item))
          : items,
      ),
    }));
  }

  function addRow() {
    setSheet((current) => ({
      ...current,
      rows: [...current.rows, Array.from({ length: current.rows[0]?.length ?? 6 }, () => "")],
    }));
  }

  function addColumn() {
    setSheet((current) => ({
      ...current,
      rows: current.rows.map((items) => [...items, ""]),
    }));
  }

  function removeRow(index: number) {
    setSheet((current) => ({ ...current, rows: current.rows.filter((_, i) => i !== index) }));
  }

  function removeColumn(index: number) {
    setSheet((current) => ({
      ...current,
      rows: current.rows.map((items) => items.filter((_, i) => i !== index)),
    }));
  }

  async function handleCreate() {
    setStatus(null);
    const id = await createPage("Nova Planilha", "spreadsheet");
    if (id) setActiveId(id);
  }

  async function importWorkbook(buffer: ArrayBuffer, name: string) {
    const workbook = XLSX.read(buffer, { type: "array", cellDates: false });
    const first = workbook.Sheets[workbook.SheetNames[0]];
    if (!first) throw new Error("empty_workbook");
    const values = XLSX.utils.sheet_to_json<(string | number | null)[]>(first, {
      header: 1,
      defval: "",
      raw: false,
    });
    const rows = values.map((row) => row.map((value) => (value == null ? "" : String(value))));
    if (rows.length === 0) throw new Error("empty_workbook");
    setSheet({ name: name.replace(/\.[^.]+$/, ""), rows });
    setTitle((current) => current || name.replace(/\.[^.]+$/, ""));
  }

  async function handleUpload(file: File | undefined) {
    if (!file) return;
    setStatus(null);
    try {
      const stored = await uploadStoredFile(file);
      setFileId(stored.id);
      if (activeId) await updatePage(activeId, { fileId: stored.id, fileKind: stored.kind });
      if (
        stored.mime === MIME ||
        stored.mime === "text/csv" ||
        /\.(xlsx|csv)$/i.test(file.name)
      ) {
        const blob = await downloadStoredFile(stored.id);
        await importWorkbook(await blob.arrayBuffer(), file.name);
      }
      await refresh();
      setStatus("Arquivo importado para o editor.");
    } catch (cause) {
      setStatus(
        cause instanceof FileStorageApiError ? cause.message : "Não foi possível importar o arquivo.",
      );
    }
  }

  async function handleOpen(stored: StoredFile) {
    try {
      const blob = await downloadStoredFile(stored.id);
      if (stored.mime === MIME || stored.mime === "text/csv" || /\.(xlsx|csv)$/i.test(stored.name)) {
        await importWorkbook(await blob.arrayBuffer(), stored.name);
        setFileId(stored.id);
        setStatus("Arquivo aberto no editor.");
        return;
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
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet(sheet.rows), "Dados");
      const output = XLSX.write(workbook, { bookType: "xlsx", type: "array" });
      const safeName = `${(title || sheet.name || "planilha").replace(/[^a-zA-Z0-9_-]+/g, "_")}.xlsx`;
      const stored = await uploadStoredFile(new File([output], safeName, { type: MIME }));
      setFileId(stored.id);
      await updatePage(activeId, {
        title,
        sheet: toStoredSpreadsheet(sheet),
        fileId: stored.id,
        fileKind: stored.kind,
      });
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
    <div className="mx-auto flex min-h-screen w-full max-w-[1500px] flex-col gap-6 bg-[radial-gradient(circle_at_top,rgba(16,185,129,0.12),transparent_38%)] px-6 py-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="text-primary" size={22} />
            <h1 className="text-3xl font-semibold tracking-tight">Planilhas</h1>
            <Badge variant="secondary">Beta</Badge>
          </div>
          <p className="max-w-2xl text-sm text-muted-foreground">
            Importe, edite e salve planilhas diretamente no sistema. Suas alterações são persistidas automaticamente.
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
            <FileUp size={16} /> Importar arquivo
          </Button>
          <Button onClick={() => void handleCreate()}>
            <Plus size={16} /> Nova planilha
          </Button>
          <input
            ref={uploadRef}
            type="file"
            className="hidden"
            accept=".xlsx,.csv,.txt"
            onChange={(event) => void handleUpload(event.target.files?.[0])}
          />
        </div>
      </div>

      {status ? <p className="text-sm text-muted-foreground">{status}</p> : null}

      <div className="grid gap-6 xl:grid-cols-[260px_minmax(0,1fr)_280px]">
        <aside className="rounded-[24px] border border-white/60 bg-card/75 p-3 shadow-[0_18px_60px_-35px_rgba(15,23,42,0.6)] backdrop-blur-xl dark:border-white/10">
          <p className="px-2 pb-3 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
            Suas planilhas
          </p>
          <div className="flex flex-col gap-1">
            {documents.length === 0 ? (
              <p className="px-2 py-6 text-center text-sm text-muted-foreground">Nenhuma planilha ainda.</p>
            ) : (
              documents.map((page: Page) => (
                <Button
                  key={page.id}
                  type="button"
                  variant={page.id === activeId ? "secondary" : "ghost"}
                  className="justify-start"
                  onClick={() => setActiveId(page.id)}
                >
                  <span className="line-clamp-1">{page.title}</span>
                </Button>
              ))
            )}
          </div>
        </aside>

        <section className="flex min-w-0 flex-col gap-4">
          {active ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-[24px] border border-white/60 bg-card/75 p-4 shadow-[0_18px_60px_-35px_rgba(15,23,42,0.6)] backdrop-blur-xl dark:border-white/10">
                <Input
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  placeholder="Título da planilha"
                  className="max-w-md border-0 bg-transparent text-xl font-semibold shadow-none focus-visible:ring-0"
                  aria-label="Título da planilha"
                />
                {fileId ? (
                  <p className="flex items-center gap-2 text-xs text-muted-foreground">
                    <Link2 size={13} /> Vinculada a um arquivo salvo
                  </p>
                ) : null}
              </div>

              <div className="overflow-hidden rounded-[28px] border border-white/60 bg-card/80 shadow-[0_24px_80px_-40px_rgba(15,23,42,0.7)] backdrop-blur-xl dark:border-white/10">
                <div className="flex flex-wrap gap-2 border-b p-3">
                  <Button size="sm" variant="outline" onClick={addRow}>
                    <Rows3 size={14} /> Linha
                  </Button>
                  <Button size="sm" variant="outline" onClick={addColumn}>
                    <Columns3 size={14} /> Coluna
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => removeRow(Math.max(0, sheet.rows.length - 1))}
                  >
                    <Trash2 size={14} /> Última linha
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => removeColumn(Math.max(0, columnCount - 1))}>
                    <Trash2 size={14} /> Última coluna
                  </Button>
                </div>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-12 bg-muted/40 text-center">#</TableHead>
                      {Array.from({ length: columnCount }, (_, column) => (
                        <TableHead key={column} className="min-w-32 bg-muted/40 text-center">
                          {columnLabel(column)}
                        </TableHead>
                      ))}
                      <TableHead className="w-12 bg-muted/40" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {sheet.rows.map((row, rowIndex) => (
                      <TableRow key={rowIndex}>
                        <TableCell className="bg-muted/20 text-center text-xs text-muted-foreground">
                          {rowIndex + 1}
                        </TableCell>
                        {Array.from({ length: columnCount }, (_, columnIndex) => (
                          <TableCell key={columnIndex} className="p-1">
                            <Input
                              value={row[columnIndex] ?? ""}
                              onChange={(event) => setCell(rowIndex, columnIndex, event.target.value)}
                              className="h-9 border-transparent bg-transparent text-sm shadow-none focus-visible:border-primary/40"
                              aria-label={`${columnLabel(columnIndex)}${rowIndex + 1}`}
                            />
                          </TableCell>
                        ))}
                        <TableCell>
                          <Button size="icon" variant="ghost" onClick={() => removeRow(rowIndex)}>
                            <Trash2 size={14} />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => void handleSaveToFiles()}>
                  <Download size={16} /> Exportar e salvar
                </Button>
                <Button onClick={() => void handleSaveToFiles()}>
                  <Save size={16} /> Salvar versão
                </Button>
              </div>
            </>
          ) : (
            <div className="rounded-[28px] border border-dashed border-white/60 bg-card/70 p-16 text-center backdrop-blur-xl dark:border-white/10">
              <FileSpreadsheet className="mx-auto mb-4 text-muted-foreground" size={32} />
              <p className="font-medium">Comece uma nova planilha</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Crie do zero ou importe um arquivo compatível.
              </p>
              <Button className="mt-5" onClick={() => void handleCreate()}>
                <Plus size={16} /> Criar planilha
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
            <p className="px-2 py-6 text-center text-sm text-muted-foreground">Nenhum arquivo enviado.</p>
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
