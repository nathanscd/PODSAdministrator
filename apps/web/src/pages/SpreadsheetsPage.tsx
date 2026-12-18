import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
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
} from "../services/fileStorageApi";
import type { SpreadsheetDocument } from "../types";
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

function buildWorkbook(sheet: SpreadsheetDocument): ArrayBuffer {
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet(sheet.rows), "Dados");
  return XLSX.write(workbook, { bookType: "xlsx", type: "array" }) as ArrayBuffer;
}

function safeFileName(title: string, fallback: string): string {
  const base = (title || fallback || "planilha").replace(/[^a-zA-Z0-9_-]+/g, "_");
  return `${base}.xlsx`;
}

export default function SpreadsheetsPage() {
  const navigate = useNavigate();
  const { id: spreadsheetId } = useParams<{ id: string }>();
  const { pages, loading: pagesLoading, updatePage } = usePages();
  const { refresh } = useStoredFiles("spreadsheet");

  const documents = useMemo(
    () => pages.filter((page) => page.type === "spreadsheet"),
    [pages],
  );
  const active = useMemo(
    () => documents.find((page) => page.id === spreadsheetId) ?? null,
    [documents, spreadsheetId],
  );

  const [title, setTitle] = useState("");
  const [sheet, setSheet] = useState<SpreadsheetDocument>(createEmptySpreadsheet);
  const [fileId, setFileId] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const hydrated = useRef(false);
  const uploadRef = useRef<HTMLInputElement | null>(null);

  // Hidrata só quando a planilha aberta muda. Depender de `active` inteiro
  // re-hidrataria a cada autosave e apagaria o que está sendo digitado.
  useEffect(() => {
    if (!active) return;
    hydrated.current = false;
    setTitle(active.title);
    setSheet(fromStoredSpreadsheet(active.sheet) ?? createEmptySpreadsheet());
    setFileId(active.fileId ?? null);
    const frame = requestAnimationFrame(() => {
      hydrated.current = true;
    });
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active?.id]);

  useEffect(() => {
    if (!spreadsheetId || !hydrated.current) return;
    const timer = window.setTimeout(() => {
      setSaving(true);
      void updatePage(spreadsheetId, {
        title,
        sheet: toStoredSpreadsheet(sheet),
        fileId,
      })
        .catch(() => {
          setStatus("Não foi possível salvar. Tente novamente.");
        })
        .finally(() => setSaving(false));
    }, 700);
    return () => window.clearTimeout(timer);
  }, [spreadsheetId, title, sheet, fileId, updatePage]);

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
    if (!file || !spreadsheetId) return;
    setStatus(null);
    try {
      const stored = await uploadStoredFile(file);
      setFileId(stored.id);
      await updatePage(spreadsheetId, { fileId: stored.id, fileKind: stored.kind });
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

  function handleDownload() {
    const blob = new Blob([buildWorkbook(sheet)], { type: MIME });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = safeFileName(title, sheet.name);
    link.click();
    URL.revokeObjectURL(url);
  }

  async function handleSave() {
    if (!spreadsheetId) return;
    setStatus(null);
    setSaving(true);
    try {
      const stored = await uploadStoredFile(
        new File([buildWorkbook(sheet)], safeFileName(title, sheet.name), { type: MIME }),
      );
      setFileId(stored.id);
      await updatePage(spreadsheetId, {
        title,
        sheet: toStoredSpreadsheet(sheet),
        fileId: stored.id,
        fileKind: stored.kind,
      });
      await refresh();
      setStatus("Versão salva.");
    } catch (cause) {
      setStatus(
        cause instanceof FileStorageApiError
          ? cause.message
          : "Não foi possível salvar a versão.",
      );
    } finally {
      setSaving(false);
    }
  }

  if (pagesLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> Abrindo planilha...
      </div>
    );
  }

  if (!active) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-center">
        <FileSpreadsheet className="h-8 w-8 text-muted-foreground" />
        <div className="space-y-1">
          <p className="font-medium">Planilha não encontrada</p>
          <p className="text-sm text-muted-foreground">
            Ela pode ter sido excluída ou o link está incorreto.
          </p>
        </div>
        <Button variant="outline" onClick={() => navigate("/planilhas")} className="gap-2">
          <ChevronLeft className="h-4 w-4" /> Voltar para planilhas
        </Button>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bg-app)]">
      <header className="sticky top-0 z-20 border-b border-[var(--border-color)] bg-[var(--bg-app)]/80 backdrop-blur-xl">
        <div className="mx-auto flex h-14 w-full max-w-[1400px] items-center gap-2 px-4 md:px-6">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => navigate("/planilhas")}
            aria-label="Voltar para planilhas"
            className="rounded-full"
          >
            <ChevronLeft className="h-5 w-5" />
          </Button>

          <Input
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Sem título"
            aria-label="Título da planilha"
            className="h-9 max-w-sm border-0 bg-transparent px-2 text-[15px] font-semibold shadow-none focus-visible:ring-0"
          />

          {fileId ? (
            <span className="hidden items-center gap-1.5 text-xs text-muted-foreground sm:flex">
              <Link2 className="h-3.5 w-3.5" /> arquivo vinculado
            </span>
          ) : null}

          <div className="ml-auto flex items-center gap-1">
            {saving ? (
              <span className="mr-2 hidden text-xs text-muted-foreground sm:inline">
                Salvando…
              </span>
            ) : null}
            <input
              ref={uploadRef}
              type="file"
              className="hidden"
              accept=".xlsx,.csv,.txt"
              onChange={(event) => void handleUpload(event.target.files?.[0])}
            />
            <Button
              variant="ghost"
              size="sm"
              className="gap-2 rounded-full"
              onClick={() => uploadRef.current?.click()}
            >
              <FileUp className="h-4 w-4" />
              <span className="hidden sm:inline">Importar</span>
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="gap-2 rounded-full"
              onClick={handleDownload}
            >
              <Download className="h-4 w-4" />
              <span className="hidden sm:inline">Baixar</span>
            </Button>
            <Button size="sm" className="gap-2 rounded-full px-4" onClick={() => void handleSave()}>
              <Save className="h-4 w-4" />
              Salvar
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-[1400px] flex-1 flex-col gap-3 px-4 py-6 md:px-6">
        {status ? (
          <p role="status" className="text-xs text-muted-foreground">
            {status}
          </p>
        ) : null}

        <section className="overflow-hidden rounded-2xl border border-[var(--border-color)] bg-card shadow-[0_1px_2px_rgba(15,23,42,0.04),0_16px_40px_-32px_rgba(15,23,42,0.4)]">
          <div className="flex flex-wrap items-center gap-1 border-b border-[var(--border-color)] px-3 py-2">
            <Button size="sm" variant="ghost" className="gap-1.5" onClick={addRow}>
              <Rows3 className="h-3.5 w-3.5" /> Linha
            </Button>
            <Button size="sm" variant="ghost" className="gap-1.5" onClick={addColumn}>
              <Columns3 className="h-3.5 w-3.5" /> Coluna
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="gap-1.5 text-muted-foreground"
              onClick={() => removeRow(Math.max(0, sheet.rows.length - 1))}
            >
              <Trash2 className="h-3.5 w-3.5" /> Última linha
            </Button>
            <Button
              size="sm"
              variant="ghost"
              className="gap-1.5 text-muted-foreground"
              onClick={() => removeColumn(Math.max(0, columnCount - 1))}
            >
              <Trash2 className="h-3.5 w-3.5" /> Última coluna
            </Button>
            <span className="ml-auto px-2 text-xs text-muted-foreground">
              {sheet.rows.length} linhas × {columnCount} colunas
            </span>
          </div>

          <div className="max-h-[calc(100vh-220px)] overflow-auto">
            <Table>
              <TableHeader>
                <TableRow className="border-b border-[var(--border-color)] hover:bg-transparent">
                  <TableHead className="sticky top-0 z-10 w-12 bg-card text-center text-xs font-medium text-muted-foreground">
                    #
                  </TableHead>
                  {Array.from({ length: columnCount }, (_, column) => (
                    <TableHead
                      key={column}
                      className="sticky top-0 z-10 min-w-32 bg-card text-center text-xs font-medium text-muted-foreground"
                    >
                      {columnLabel(column)}
                    </TableHead>
                  ))}
                  <TableHead className="sticky top-0 z-10 w-10 bg-card" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {sheet.rows.map((row, rowIndex) => (
                  <TableRow
                    key={rowIndex}
                    className="border-b border-[var(--border-color)]/60 transition-colors hover:bg-muted/40"
                  >
                    <TableCell className="text-center text-xs tabular-nums text-muted-foreground">
                      {rowIndex + 1}
                    </TableCell>
                    {Array.from({ length: columnCount }, (_, columnIndex) => (
                      <TableCell key={columnIndex} className="p-0.5">
                        <Input
                          value={row[columnIndex] ?? ""}
                          onChange={(event) =>
                            setCell(rowIndex, columnIndex, event.target.value)
                          }
                          className="h-9 rounded-md border-transparent bg-transparent px-2 text-sm shadow-none focus-visible:border-primary/40"
                          aria-label={`${columnLabel(columnIndex)}${rowIndex + 1}`}
                        />
                      </TableCell>
                    ))}
                    <TableCell className="p-0.5 text-center">
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7 rounded-full text-muted-foreground opacity-0 transition-opacity hover:text-destructive group-hover/row:opacity-100"
                        onClick={() => removeRow(rowIndex)}
                        aria-label={`Remover linha ${rowIndex + 1}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <button
            type="button"
            onClick={addRow}
            className="flex w-full items-center justify-center gap-1.5 border-t border-[var(--border-color)] py-2.5 text-xs text-muted-foreground transition-colors hover:bg-muted/40 hover:text-foreground"
          >
            <Plus className="h-3.5 w-3.5" /> Adicionar linha
          </button>
        </section>
      </main>
    </div>
  );
}