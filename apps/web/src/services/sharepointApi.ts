/** Typed, credential-blind client for the SharePoint connection functions.
 *
 * Every call is authenticated with the Firebase ID token and sent to the
 * configured Cloud Functions base URL. This module never reads or writes
 * browser storage, never parses the query string, and never retains a token,
 * cache, code, state or secret in memory beyond the single request in flight.
 */
import { auth } from "../firebase";

export type ConnectionStatus =
  | "disabled"
  | "disconnected"
  | "connected"
  | "syncing"
  | "problems";

export interface ConnectionStatusResponse {
  status?: unknown;
  enabled?: unknown;
  accountEmail?: unknown;
  lastSuccessfulSyncAt?: unknown;
}

export interface DisconnectResponse {
  status?: unknown;
  enabled?: unknown;
}

export interface SetEnabledResponse {
  status?: unknown;
  enabled?: unknown;
}

const AUTHENTICATED_ENDPOINTS = {
  status: "sharepoint_connection_status",
  setEnabled: "sharepoint_set_enabled",
  oauthStart: "sharepoint_oauth_start",
  disconnect: "sharepoint_disconnect",
} as const;

type AuthenticatedEndpoint = keyof typeof AUTHENTICATED_ENDPOINTS;

const MICROSOFT_AUTHORITY_HOSTS = new Set(["login.microsoftonline.com"]);

/** Sanitized client error: `code` is a stable identifier, never a response body. */
export class SharePointApiError extends Error {
  readonly code: string;

  constructor(code: string) {
    super(code);
    this.name = "SharePointApiError";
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
    throw new SharePointApiError("authentication_required");
  }
  return currentUser.getIdToken();
}

async function authenticatedFetch(
  endpoint: AuthenticatedEndpoint,
  init: { method: "GET" | "POST"; body?: Record<string, unknown> },
): Promise<Response> {
  const root = baseUrl();
  if (!root) {
    throw new SharePointApiError("integration_unconfigured");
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
    return await fetch(`${root}/${AUTHENTICATED_ENDPOINTS[endpoint]}`, {
      method: init.method,
      headers,
      body: serializedBody,
      cache: "no-store",
    });
  } catch {
    throw new SharePointApiError("network_unavailable");
  }
}

async function readJson(response: Response): Promise<Record<string, unknown>> {
  if (!response.ok) {
    throw new SharePointApiError("request_failed");
  }
  try {
    const payload: unknown = await response.json();
    if (payload && typeof payload === "object" && !Array.isArray(payload)) {
      return payload as Record<string, unknown>;
    }
  } catch {
    // Fall through to the generic error below.
  }
  throw new SharePointApiError("invalid_response");
}

export async function getConnectionStatus(): Promise<ConnectionStatusResponse> {
  const response = await authenticatedFetch("status", { method: "GET" });
  const payload = await readJson(response);
  return {
    status: payload.status,
    enabled: payload.enabled,
    accountEmail: payload.accountEmail,
    lastSuccessfulSyncAt: payload.lastSuccessfulSyncAt,
  };
}

function validateAuthorizationUrl(value: unknown): string {
  const url = readText(value);
  if (!url) {
    throw new SharePointApiError("authorization_url_missing");
  }
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new SharePointApiError("authorization_url_invalid");
  }
  if (parsed.protocol !== "https:" || !MICROSOFT_AUTHORITY_HOSTS.has(parsed.hostname)) {
    throw new SharePointApiError("authorization_url_invalid");
  }
  return url;
}

/** Return the backend-issued HTTPS URL; navigation is the caller's decision. */
export async function startOAuth(): Promise<string> {
  const response = await authenticatedFetch("oauthStart", { method: "POST" });
  const payload = await readJson(response);
  return validateAuthorizationUrl(payload.authorizationUrl);
}

/** Ask the backend to revoke best-effort and clear the local credential link. */
export async function disconnect(): Promise<DisconnectResponse> {
  const response = await authenticatedFetch("disconnect", { method: "POST" });
  const payload = await readJson(response);
  return { status: payload.status, enabled: payload.enabled };
}

/** Flip the integration flag; the backend owns the resulting status projection. */
export async function setIntegrationEnabled(
  enabled: boolean,
): Promise<SetEnabledResponse> {
  const response = await authenticatedFetch("setEnabled", {
    method: "POST",
    body: { enabled },
  });
  const payload = await readJson(response);
  return { status: payload.status, enabled: payload.enabled };
}
