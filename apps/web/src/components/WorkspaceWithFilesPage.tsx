import { useRef, useState, type ReactNode } from "react";
import { Link2, Paperclip, Upload } from "lucide-react";
import { Badge } from "../components/ui/badge";
import { Button } from "../components/ui/button";
import { usePages } from "../hooks/usePages";
import { useStoredFiles } from "../hooks/useStoredFiles";
import {
  downloadStoredFile,
  FileStorageApiError,
  uploadStoredFile,
  type StoredFile,
} from "../services/fileStorageApi";

interface WorkspaceWithFilesPageProps {
  children: ReactNode;
  pageId?: string;
}

export default function WorkspaceWithFilesPage({
  children,
  pageId,
}: WorkspaceWithFilesPageProps) {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const uploadRef = useRef<HTMLInputElement | null>(null);
  const { pages, updatePage } = usePages();
  const { files, loading, error, refresh } = useStoredFiles();
  const page = pages.find((item) => item.id === pageId);
  const linkedId = page?.fileId ?? null;

  async function handleUpload(file: File | undefined) {
    if (!file) return;
    setStatus(null);
    try {
      const stored = await uploadStoredFile(file);
      if (pageId) await updatePage(pageId, { fileId: stored.id, fileKind: stored.kind });
      await refresh();
      setStatus("Arquivo enviado e vinculado.");
    } catch (cause) {
      setStatus(
        cause instanceof FileStorageApiError ? cause.message : "Não foi possível enviar o arquivo.",
      );
    }
  }

  async function handleDownload(stored: StoredFile) {
    try {
      const blob = await downloadStoredFile(stored.id);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = stored.name;
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 30000);
    } catch (cause) {
      setStatus(
        cause instanceof FileStorageApiError ? cause.message : "Não foi possível abrir o arquivo.",
      );
    }
  }

  return (
    <>
      {children}
      <div className="fixed bottom-6 right-6 z-50 flex flex-col items-end gap-3">
        {open ? (
          <div className="w-80 rounded-2xl border bg-card p-4 shadow-2xl">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Paperclip size={16} />
                <p className="text-sm font-semibold">Arquivos da anotação</p>
              </div>
              <Button size="sm" variant="ghost" onClick={() => setOpen(false)}>
                Fechar
              </Button>
            </div>
            {linkedId ? (
              <p className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
                <Link2 size={13} /> Um arquivo está vinculado
              </p>
            ) : null}
            {status ? <p className="mt-2 text-xs text-muted-foreground">{status}</p> : null}
            {error ? <p className="mt-2 text-xs text-destructive">{error}</p> : null}
            <Button
              size="sm"
              variant="outline"
              className="mt-3 w-full"
              onClick={() => uploadRef.current?.click()}
            >
              <Upload size={14} /> Enviar e vincular
            </Button>
            <input
              ref={uploadRef}
              type="file"
              className="hidden"
              accept=".txt,.csv,.pdf,.png,.jpg,.jpeg,.xlsx,.pptx,.docx"
              onChange={(event) => void handleUpload(event.target.files?.[0])}
            />
            <div className="mt-3 max-h-56 space-y-2 overflow-y-auto">
              {loading ? (
                <p className="py-4 text-center text-xs text-muted-foreground">Carregando...</p>
              ) : files.length === 0 ? (
                <p className="py-4 text-center text-xs text-muted-foreground">Nenhum arquivo.</p>
              ) : (
                files.map((file) => (
                  <div key={file.id} className="rounded-xl border p-2">
                    <p className="truncate text-xs font-medium">{file.name}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <Badge variant="outline">{file.kind}</Badge>
                      <Button size="sm" variant="ghost" onClick={() => void handleDownload(file)}>
                        Abrir
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          if (!pageId) return;
                          void updatePage(pageId, {
                            fileId: file.id,
                            fileKind: file.kind,
                          });
                        }}
                      >
                        Vincular
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        ) : null}
        <Button onClick={() => setOpen((current) => !current)} className="rounded-full shadow-xl">
          <Paperclip size={16} /> Arquivos
        </Button>
      </div>
    </>
  );
}
