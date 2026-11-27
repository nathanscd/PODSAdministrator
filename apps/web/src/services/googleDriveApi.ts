import { auth } from "../firebase";

export type GoogleDriveConnectionStatus =
  | "disabled"
  | "disconnected"
  | "connected"
  | "syncing"
  | "problems";

export interface GoogleDriveStatusResponse {
  status?: unknown;
  enabled?: unknown;
  lastSuccessfulSyncAt?: unknown;
}

export interface GoogleDriveMutationResponse {
  status?: unknown;
  enabled?: unknown;
}

const ENDPOINTS = {
  status: "google_drive_connection_status",
  setEnabled: "google_drive_set_enabled",
  oauthStart: "google_drive_oauth_start",
  disconnect: "google_drive_disconnect",
} as const;

type Endpoint = keyof typeof ENDPOINTS;

const GOOGLE_AUTHORITY_HOSTS = new Set(["accounts.google.com"]);

export class GoogleDriveApiError extends Error {
  readonly code: string;

  constructor(code: string) {
    super(code);
    this.name = "GoogleDriveApiError";
    this.code = code;
  }
}

function readText(value: unknown): string {
  return typeof value === "string" && value.trim() ? value.trim() : "";
}

function baseUrl(): string {
  return readText(import.meta.env.VITE_SHAREPOINT_FUNCTIONS_URL).replace(/\/+$/, "");
}

async function idToken(): Promise<string> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new GoogleDriveApiError("authentication_required");
  }
  return currentUser.getIdToken();
}

async function authenticatedFetch(
  endpoint: Endpoint,
  init: { method: "GET" | "POST"; body?: Record<string, unknown> },
): Promise<Response> {
  const root = baseUrl();
  if (!root) {
    throw new GoogleDriveApiError("integration_unconfigured");
  }
  const token = await idToken();
  const headers: Record<string, string> = {
    Authorization: `Bearer ${token}`,
    Accept: "application/json",
  };
  if (init.method === "POST") {
    headers["Content-Type"] = "application/json";
  }
  const serializedBody =
    init.body !== undefined
      ? JSON.stringify(init.body)
      : init.method === "POST"
        ? "{}"
        : undefined;
  try {
    return await fetch(`${root}/${ENDPOINTS[endpoint]}`, {
      method: init.method,
      headers,
      body: serializedBody,
      cache: "no-store",
    });
  } catch {
    throw new GoogleDriveApiError("network_unavailable");
  }
}

async function readJson(response: Response): Promise<Record<string, unknown>> {
  if (!response.ok) {
    throw new GoogleDriveApiError("request_failed");
  }
  try {
    const payload: unknown = await response.json();
    if (payload && typeof payload === "object" && !Array.isArray(payload)) {
      return payload as Record<string, unknown>;
    }
  } catch {
    throw new GoogleDriveApiError("invalid_response");
  }
  throw new GoogleDriveApiError("invalid_response");
}

function validateAuthorizationUrl(value: unknown): string {
  const url = readText(value);
  if (!url) {
    throw new GoogleDriveApiError("authorization_url_missing");
  }
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new GoogleDriveApiError("authorization_url_invalid");
  }
  if (parsed.protocol !== "https:" || !GOOGLE_AUTHORITY_HOSTS.has(parsed.hostname)) {
    throw new GoogleDriveApiError("authorization_url_invalid");
  }
  return url;
}

export async function getConnectionStatus(): Promise<GoogleDriveStatusResponse> {
  const response = await authenticatedFetch("status", { method: "GET" });
  const payload = await readJson(response);
  return {
    status: payload.status,
    enabled: payload.enabled,
    lastSuccessfulSyncAt: payload.lastSuccessfulSyncAt,
  };
}

export async function startOAuth(): Promise<string> {
  const response = await authenticatedFetch("oauthStart", { method: "POST" });
  const payload = await readJson(response);
  return validateAuthorizationUrl(payload.authorizationUrl);
}

export async function disconnect(): Promise<GoogleDriveMutationResponse> {
  const response = await authenticatedFetch("disconnect", { method: "POST" });
  const payload = await readJson(response);
  return { status: payload.status, enabled: payload.enabled };
}

export async function setIntegrationEnabled(
  enabled: boolean,
): Promise<GoogleDriveMutationResponse> {
  const response = await authenticatedFetch("setEnabled", {
    method: "POST",
    body: { enabled },
  });
  const payload = await readJson(response);
  return { status: payload.status, enabled: payload.enabled };
}
