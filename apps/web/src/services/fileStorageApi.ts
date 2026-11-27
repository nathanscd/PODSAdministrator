import { auth } from "../firebase";

const ENDPOINTS = {
  upload: "sharepoint_file_upload",
  list: "sharepoint_files",
  content: "sharepoint_file_content",
} as const;

export type StoredFileKind = "document" | "spreadsheet" | "presentation" | "image" | "other";

export interface StoredFileAuthor {
  uid: string | null;
  name: string | null;
  email: string | null;
}

export interface StoredFile {
  id: string;
  name: string;
  mime: string;
  kind: StoredFileKind;
  sizeBytes: number;
  contentHash: string | null;
  status: string;
  version: number;
  createdAt: string | null;
  updatedAt: string | null;
  author: StoredFileAuthor;
}

export type StoredFileStorageKind = "r2" | "google_drive" | "unknown";

export interface StoredFileList {
  items: StoredFile[];
  capabilities: { r2Storage: boolean; googleDrive: boolean };
  storage: { kind: StoredFileStorageKind };
}

const ERROR_MESSAGES: Record<string, string> = {
  authentication_required: "Entre na conta para acessar seus arquivos.",
  integration_unconfigured: "O armazenamento de arquivos ainda não foi configurado.",
  invalid_request: "Não foi possível processar este arquivo.",
  unsupported_media_type: "Este tipo de arquivo não é suportado.",
  payload_too_large: "Este arquivo excede o tamanho permitido.",
  rate_limited: "Muitas solicitações. Tente novamente em instantes.",
  not_found: "Arquivo não encontrado.",
  storage_unavailable: "O armazenamento está temporariamente indisponível.",
  storage_failed: "Não foi possível concluir a operação.",
  network_unavailable: "Não foi possível contatar o serviço de arquivos.",
  invalid_response: "O serviço de arquivos retornou uma resposta inválida.",
  request_failed: "Não foi possível concluir a solicitação.",
};

export class FileStorageApiError extends Error {
  readonly code: string;

  constructor(code: string) {
    super(ERROR_MESSAGES[code] ?? ERROR_MESSAGES.request_failed);
    this.name = "FileStorageApiError";
    this.code = code;
  }
}

function resolveBaseUrl(): string {
  const configured = import.meta.env.VITE_SHAREPOINT_FUNCTIONS_URL;
  if (typeof configured !== "string" || !configured.trim()) {
    throw new FileStorageApiError("integration_unconfigured");
  }
  return configured.trim().replace(/\/+$/, "");
}

async function idToken(): Promise<string> {
  const user = auth.currentUser;
  if (!user) throw new FileStorageApiError("authentication_required");
  return user.getIdToken();
}

function readText(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value : null;
}

function readNumber(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

function readAuthor(value: unknown): StoredFileAuthor {
  const source = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  return {
    uid: readText(source.uid),
    name: readText(source.name),
    email: readText(source.email),
  };
}

function readFile(value: unknown): StoredFile | null {
  if (!value || typeof value !== "object") return null;
  const source = value as Record<string, unknown>;
  const id = readText(source.id);
  const name = readText(source.name);
  const mime = readText(source.mime);
  if (!id || !name || !mime) return null;
  const kind = readText(source.kind);
  return {
    id,
    name,
    mime,
    kind: (kind === "document" ||
    kind === "spreadsheet" ||
    kind === "presentation" ||
    kind === "image" ||
    kind === "other"
      ? kind
      : "other") as StoredFileKind,
    sizeBytes: readNumber(source.sizeBytes),
    contentHash: readText(source.contentHash),
    status: readText(source.status) ?? "stored",
    version: readNumber(source.version) || 1,
    createdAt: readText(source.createdAt),
    updatedAt: readText(source.updatedAt),
    author: readAuthor(source.author),
  };
}

async function errorCode(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as {
      code?: string;
      error?: { code?: string };
    };
    return body.code || body.error?.code || "request_failed";
  } catch {
    return "request_failed";
  }
}

export async function listStoredFiles(kind?: StoredFileKind): Promise<StoredFileList> {
  const [token, base] = await Promise.all([idToken(), Promise.resolve(resolveBaseUrl())]);
  const params = new URLSearchParams();
  if (kind) params.set("kind", kind);
  const suffix = params.toString();
  const response = await fetch(`${base}/${ENDPOINTS.list}${suffix ? `?${suffix}` : ""}`, {
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
    },
    cache: "no-store",
  });
  if (!response.ok) throw new FileStorageApiError(await errorCode(response));
  const body = (await response.json()) as Record<string, unknown>;
  const values = Array.isArray(body.items) ? body.items : [];
  const items = values.map(readFile).filter((item): item is StoredFile => item !== null);
  const capabilities = body.capabilities;
  const storage = body.storage;
  const capabilityRecord =
    capabilities && typeof capabilities === "object"
      ? (capabilities as Record<string, unknown>)
      : {};
  const storageRecord =
    storage && typeof storage === "object" ? (storage as Record<string, unknown>) : {};
  const storageKind = storageRecord.kind;
  return {
    items,
    capabilities: {
      r2Storage: capabilityRecord.r2Storage === true,
      googleDrive: capabilityRecord.googleDrive === true,
    },
    storage: {
      kind:
        storageKind === "r2" || storageKind === "google_drive"
          ? storageKind
          : "unknown",
    },
  };
}

export async function uploadStoredFile(file: File): Promise<StoredFile> {
  const [token, base] = await Promise.all([idToken(), Promise.resolve(resolveBaseUrl())]);
  const form = new FormData();
  form.append("file", file);
  let response: Response;
  try {
    response = await fetch(`${base}/${ENDPOINTS.upload}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: form,
      cache: "no-store",
    });
  } catch {
    throw new FileStorageApiError("network_unavailable");
  }
  if (!response.ok) throw new FileStorageApiError(await errorCode(response));
  const created = readFile(await response.json());
  if (!created) throw new FileStorageApiError("invalid_response");
  return created;
}

export async function downloadStoredFile(id: string): Promise<Blob> {
  const [token, base] = await Promise.all([idToken(), Promise.resolve(resolveBaseUrl())]);
  const params = new URLSearchParams({ fileId: id });
  let response: Response;
  try {
    response = await fetch(`${base}/${ENDPOINTS.content}?${params.toString()}`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
  } catch {
    throw new FileStorageApiError("network_unavailable");
  }
  if (!response.ok) throw new FileStorageApiError(await errorCode(response));
  return response.blob();
}
