export type DocumentSource = "sharepoint" | "r2";

export type DocumentKind = "folder" | "file";

export type SyncState =
  | "pending"
  | "syncing"
  | "synced"
  | "requires_auth"
  | "conflict"
  | "failed";

export interface DocumentEntry {
  id: string;
  parentId: string | null;
  name: string;
  kind: DocumentKind;
  source: DocumentSource;
  syncState: SyncState;
  mimeType: string | null;
  sizeBytes: number | null;
  modifiedAt: string | null;
  createdAt: string | null;
  eTag: string | null;
  createdBy: string | null;
  siteId?: string | null;
  driveId?: string | null;
  webUrl?: string | null;
}

export interface DocumentListCapabilities {
  delegatedRead: boolean;
  r2Staging: boolean;
}

export interface DocumentConnectionProjection {
  status: string | null;
  accountEmail: string | null;
}

export interface DocumentListResult {
  items: DocumentEntry[];
  capabilities: DocumentListCapabilities;
  connection: DocumentConnectionProjection;
}

export interface DocumentListParams {
  siteId?: string;
  driveId?: string;
  parentId?: string;
  query?: string;
}

export interface UploadIntentResult {
  uploadId: string;
  objectKey: string;
  normalizedFilename: string;
  mime: string;
  sizeBytes: number;
  maxBytes: number;
  expiresAt: string;
}

export interface DocumentStorageService {
  listDocuments(params?: DocumentListParams): Promise<DocumentListResult>;
  getDocumentProperties(documentId: string): Promise<DocumentEntry | null>;
  getDownloadUrl(documentId: string): Promise<string | null>;
  createFolder(parentId: string, name: string): Promise<DocumentEntry>;
  createUploadIntent(
    parentId: string,
    filename: string,
    mime: string,
    sizeBytes: number,
  ): Promise<UploadIntentResult>;
}

export const FRIENDLY_MESSAGES = {
  authentication_required: "Entre na sua conta para continuar.",
  connection_required: "Conecte sua conta Microsoft para ver seus documentos.",
  integration_unconfigured: "A integração com SharePoint ainda não foi configurada.",
  network_unavailable: "Não foi possível falar com o servidor. Tente novamente.",
  request_failed: "Não foi possível carregar os documentos. Tente novamente.",
  invalid_response: "O servidor respondeu com um formato inesperado.",
  delegated_read_unavailable: "Não foi possível ler o SharePoint com a conexão atual.",
  delegated_write_unavailable: "Não foi possível gravar com a conexão atual.",
  unsupported_media_type: "Este tipo de arquivo não é compatível.",
  payload_too_large: "Este arquivo é grande demais.",
  conflict: "Já existe um item com esse nome.",
  r2_staging_unavailable: "O armazenamento temporário ainda está sendo instalado.",
  drive_required: "Selecione uma biblioteca antes de buscar documentos.",
  not_found: "O item solicitado não está mais disponível.",
} as const;

export function documentErrorMessage(code: string): string {
  const known = (FRIENDLY_MESSAGES as Record<string, string | undefined>)[code];
  return known ?? FRIENDLY_MESSAGES.request_failed;
}
