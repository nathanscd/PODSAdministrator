import { useCallback, useEffect, useState } from "react";
import {
  FileStorageApiError,
  listStoredFiles,
  type StoredFile,
  type StoredFileKind,
} from "../services/fileStorageApi";

export function useStoredFiles(kind?: StoredFileKind) {
  const [files, setFiles] = useState<StoredFile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await listStoredFiles(kind);
      setFiles(result.items);
    } catch (cause) {
      setError(
        cause instanceof FileStorageApiError
          ? cause.message
          : "Não foi possível carregar os arquivos.",
      );
    } finally {
      setLoading(false);
    }
  }, [kind]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return { files, loading, error, refresh };
}
