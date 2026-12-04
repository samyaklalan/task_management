/**
 * Browser-side API client. Every call goes to the Next.js BFF (/api/v1/...),
 * which adds the token from the httpOnly cookie; this code never sees a token.
 */

export interface FieldError {
  field: string;
  message: string;
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details: unknown,
    readonly requestId: string | null,
  ) {
    super(message);
    this.name = "ApiError";
  }

  /** Field errors of a 422 validation_error, or the field named by a 409 conflict. */
  get fieldErrors(): FieldError[] {
    if (Array.isArray(this.details)) {
      return this.details.filter(
        (d): d is FieldError => typeof d?.field === "string" && typeof d?.message === "string",
      );
    }
    return [];
  }

  /** The current version sent with 409 stale_update (details.current). */
  get current(): unknown {
    const details = this.details as { current?: unknown } | null;
    return details?.current;
  }
}

type QueryValue = string | number | boolean | null | undefined | Array<string | number>;
export type Query = Record<string, QueryValue>;

export function toSearch(query?: Query): string {
  if (!query) return "";
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === "") continue;
    if (Array.isArray(value)) value.forEach((v) => params.append(key, String(v)));
    else params.set(key, String(value));
  }
  const text = params.toString();
  return text ? `?${text}` : "";
}

interface Options {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  query?: Query;
  signal?: AbortSignal;
  /** Base path: "/api/v1" (proxied API) or "/api" (BFF auth routes). */
  base?: string;
}

const NETWORK_MESSAGE = "Can't reach the server. Check your connection and try again.";

/** fetch() rejects only when there is no response at all (offline, server down, cancelled). */
async function send(url: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(url, init);
  } catch (error) {
    if (init.signal?.aborted) throw error; // cancelled on purpose (e.g. by TanStack Query)
    throw new ApiError(0, "network_error", NETWORK_MESSAGE, null, null);
  }
}

function goToLogin() {
  if (typeof window === "undefined") return;
  const here = `${window.location.pathname}${window.location.search}`;
  if (!window.location.pathname.startsWith("/login")) {
    // A full page load on purpose: the session ended, so nothing from it stays in memory.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign(`/login?next=${encodeURIComponent(here)}`);
  }
}

export async function api<T>(path: string, options: Options = {}): Promise<T> {
  const { method = "GET", body, query, signal, base = "/api/v1" } = options;
  const url = `${base}${path}${toSearch(query)}`;
  const init: RequestInit = {
    method,
    signal,
    // Every write says JSON, even without a body: the BFF rejects anything else (CSRF guard).
    headers: method !== "GET" ? { "content-type": "application/json" } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    credentials: "same-origin",
  };

  let response = await send(url, init);
  if (response.headers.get("x-auth-retry")) response = await send(url, init);

  if (response.status === 204) return undefined as T;
  const requestId = response.headers.get("x-request-id");

  // Read the body as text first: the connection can still drop while it arrives.
  let text: string;
  try {
    text = await response.text();
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new ApiError(0, "network_error", NETWORK_MESSAGE, null, requestId);
  }
  let data;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  // A success needs a body we can read; never hand back null in its place.
  if (response.ok && data === null) {
    throw new ApiError(response.status, "invalid_response", "The server's answer was incomplete. Please try again.", null, requestId);
  }

  if (!response.ok) {
    const error = data?.error ?? {};
    const apiError = new ApiError(
      response.status,
      error.code ?? "unknown_error",
      error.message ?? "Something went wrong.",
      error.details ?? null,
      data?.request_id ?? requestId,
    );
    if (response.status === 401 && base === "/api/v1" && apiError.code === "not_authenticated") {
      goToLogin();
    }
    throw apiError;
  }
  return data as T;
}

/** A readable sentence for any thrown error (used by toasts and error states). */
export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.code === "validation_error" && error.fieldErrors.length) {
      return error.fieldErrors.map((e) => e.message).join(" ");
    }
    return error.message;
  }
  if (error instanceof Error) return error.message;
  return "Something went wrong.";
}
