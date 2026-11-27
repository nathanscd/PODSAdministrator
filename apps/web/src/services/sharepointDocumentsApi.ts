import { auth } from "../firebase";
import {
  documentErrorMessage,
  type DocumentConnectionProjection,
  type DocumentEntry,
  type DocumentKind,
  type DocumentListCapabilities,
  type DocumentListParams,
  type DocumentListResult,
  type DocumentSource,
  type SyncState,
} from "../core/services/DocumentStorageService";

interface DocumentsResponse {
  items?: unknown[];
  capabilities?: Partial<DocumentListCapabilities>;
  connection?: Partial<DocumentConnectionProjection>;
  code?: unknown;
  error?: unknown;
}

const ENDPOINT = "sharepoint_documents";
const SOURCES: DocumentSource[] = ["sharepoint", "r2"];
const KINDS: DocumentKind[] = ["folder", "file"];
const SYNC_STATES: SyncState[] = [
  "pending",
  "syncing",
  "synced",
  "requires_auth",
  "conflict",
  "failed",
];

function readText(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function readBoolean(value: unknown): boolean {
  return value === true;
}

function readNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : null;
}

function readEnum<T extends string>(value: unknown, allowed: readonly T[]): T | null {
  const text = readText(value);
  return allowed.find((entry) => entry === text) ?? null;
}

function readCapabilities(value: unknown): DocumentListCapabilities {
  if (typeof value !== "object" || value === null) {
    return { delegatedRead: false, r2Staging: false };
  }

  const source = value as Partial<DocumentListCapabilities>;
  return {
    delegatedRead: readBoolean(source.delegatedRead),
    r2Staging: readBoolean(source.r2Staging),
  };
}

function readConnection(value: unknown): DocumentConnectionProjection {
  if (typeof value !== "object" || value === null) {
    return { status: null, accountEmail: null };
  }

  const source = value as Partial<DocumentConnectionProjection>;
  return {
    status: readText(source.status),
    accountEmail: readText(source.accountEmail),
  };
}

function readEntry(value: unknown): DocumentEntry | null {
  if (typeof value !== "object" || value === null) {
    return null;
  }

  const source = value as Record<string, unknown>;
  const id = readText(source.id);
  const name = readText(source.name);
  const kind = readEnum(source.kind, KINDS);
  const itemSource = readEnum(source.source, SOURCES);
  const syncState = readEnum(source.syncState, SYNC_STATES);
  if (!id || !name || !kind || !itemSource || !syncState) {
    return null;
  }

  return {
    id,
    parentId: readText(source.parentId),
    name,
    kind,
    source: itemSource,
    syncState,
    mimeType: readText(source.mimeType),
    sizeBytes: readNumber(source.sizeBytes),
    modifiedAt: readText(source.modifiedAt),
    createdAt: readText(source.createdAt),
    eTag: readText(source.eTag),
    createdBy: readText(source.createdBy),
    siteId: readText(source.siteId),
    driveId: readText(source.driveId),
    webUrl: readText(source.webUrl),
  };
}

function readItems(value: unknown): DocumentEntry[] | null {
  if (!Array.isArray(value)) {
    return null;
  }
  return value
    .map(readEntry)
    .filter((entry): entry is DocumentEntry => entry !== null);
}

function resolveBaseUrl(): string {
  const configured = import.meta.env.VITE_SHAREPOINT_FUNCTIONS_URL;
  const value = typeof configured === "string" ? configured.trim().replace(/\/+$/, "") : "";
  if (!value) {
    throw new Error(documentErrorMessage("integration_unconfigured"));
  }
  return value;
}

async function requireIdToken(): Promise<string> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error(documentErrorMessage("authentication_required"));
  }
  try {
    return await user.getIdToken();
  } catch {
    throw new Error(documentErrorMessage("authentication_required"));
  }
}

function endpointUrl(name: string, query?: URLSearchParams): string {
  const base = resolveBaseUrl();
  const suffix = query?.toString() ?? "";
  return `${base}/${name}${suffix ? `?${suffix}` : ""}`;
}

function errorCode(status: number, payload: DocumentsResponse): string {
  const code = readText(payload.code) ?? readText(payload.error);
  if (code) {
    return code;
  }
  if (status === 401 || status === 403) {
    return "authentication_required";
  }
  if (status === 404) {
    return "not_found";
  }
  return "request_failed";
}

export async function listDocuments(
  params: DocumentListParams = {},
): Promise<DocumentListResult> {
  const token = await requireIdToken();
  const query = new URLSearchParams();
  for (const key of ["siteId", "driveId", "parentId", "query"] as const) {
    const value = readText(params[key]);
    if (value) {
      query.set(key, value);
    }
  }
  const endpoint = endpointUrl(ENDPOINT, query);

  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      },
      cache: "no-store",
    });
  } catch {
    throw new Error(documentErrorMessage("network_unavailable"));
  }

  let payload: DocumentsResponse;
  try {
    payload = (await response.json()) as DocumentsResponse;
  } catch {
    throw new Error(documentErrorMessage("invalid_response"));
  }

  if (!response.ok) {
    throw new Error(documentErrorMessage(errorCode(response.status, payload)));
  }

  const items = readItems(payload.items);
  if (!items) {
    throw new Error(documentErrorMessage("invalid_response"));
  }

  return {
    items,
    capabilities: readCapabilities(payload.capabilities),
    connection: readConnection(payload.connection),
  };
}

export async function uploadRemoteFile(file: File): Promise<DocumentEntry> {
  const token = await requireIdToken();
  const form = new FormData();
  form.append("file", file, file.name);

  let response: Response;
  try {
    response = await fetch(endpointUrl("sharepoint_remote_upload"), {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      body: form,
      cache: "no-store",
    });
  } catch {
    throw new Error(documentErrorMessage("network_unavailable"));
  }

  let payload: DocumentsResponse;
  try {
    payload = (await response.json()) as DocumentsResponse;
  } catch {
    throw new Error(documentErrorMessage("invalid_response"));
  }

  if (!response.ok) {
    throw new Error(documentErrorMessage(errorCode(response.status, payload)));
  }

  const entry = readEntry(payload);
  if (!entry) {
    throw new Error(documentErrorMessage("invalid_response"));
  }
  return entry;
}

export async function downloadRemoteFile(entry: DocumentEntry): Promise<void> {
  if (entry.kind !== "file" || !entry.driveId) {
    throw new Error(documentErrorMessage("invalid_response"));
  }

  const token = await requireIdToken();
  const query = new URLSearchParams({
    driveId: entry.driveId,
    itemId: entry.id,
  });

  let response: Response;
  try {
    response = await fetch(endpointUrl("sharepoint_remote_file_content", query), {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "*/*",
      },
      cache: "no-store",
    });
  } catch {
    throw new Error(documentErrorMessage("network_unavailable"));
  }

  if (!response.ok) {
    let payload: DocumentsResponse = {};
    try {
      payload = (await response.json()) as DocumentsResponse;
    } catch {
      payload = {};
    }
    throw new Error(documentErrorMessage(errorCode(response.status, payload)));
  }

  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = entry.name.replace(/[^a-zA-Z0-9._\-() ]/g, "_");
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}
