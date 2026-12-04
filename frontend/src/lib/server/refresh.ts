import "server-only";

import { callBackend, type TokenPair } from "./backend";

/**
 * Single-flight token refresh (AUTH-3) for the BFF proxy.
 *
 * A refresh token works once. When several requests arrive with the same expired
 * session (parallel queries, two tabs), only the first calls AUTH-3; the others
 * wait for that same call and get the same new pair, so every response sets the
 * new cookies. Without this, the losers get 409 token_already_rotated, and the
 * browser may never receive the new cookies (for example when it cancels the
 * request that won). After the backend's 30 s grace the old token then counts as
 * stolen and every session of the user is revoked (docs/api.md 2.2).
 *
 * A successful result is kept for REUSE_WINDOW_MS (below that 30 s grace), so a
 * request that still carries the old cookie also gets the new pair.
 * The map lives in this server's memory: several Next.js servers would need a
 * shared store (e.g. Redis) instead.
 */

export type RefreshResult =
  | { kind: "ok"; tokens: TokenPair }
  /** 409 token_already_rotated outside our window (e.g. after a server restart). */
  | { kind: "retry" }
  /** 401 (invalid, expired or reused token): the session is over. */
  | { kind: "expired" }
  /** Anything else (backend down, 5xx, 429, ...): the session may still be fine, so keep the cookies. */
  | { kind: "failed"; status: number; body: string; requestId: string | null };

const REUSE_WINDOW_MS = 25_000;
const REFRESH_TIMEOUT_MS = 10_000;

interface Entry {
  result: Promise<RefreshResult>;
  /** Infinity while the call is running; a timestamp once it has succeeded. */
  until: number;
}

const recent = new Map<string, Entry>();

async function callRefresh(refreshToken: string): Promise<RefreshResult> {
  try {
    const upstream = await callBackend("/auth/refresh", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ refresh_token: refreshToken }),
      // Not tied to the browser's request: if the browser cancels it, the refresh
      // still finishes and the next request picks the new pair up from the map.
      signal: AbortSignal.timeout(REFRESH_TIMEOUT_MS),
    });
    if (upstream.ok) return { kind: "ok", tokens: (await upstream.json()) as TokenPair };
    if (upstream.status === 409) return { kind: "retry" };
    // Only 401 (invalid, expired or reused token) ends the session.
    if (upstream.status === 401) return { kind: "expired" };
    return {
      kind: "failed",
      status: upstream.status,
      body: await upstream.text(),
      requestId: upstream.headers.get("x-request-id"),
    };
  } catch {
    return {
      kind: "failed",
      status: 502,
      requestId: null,
      body: JSON.stringify({
        error: { code: "backend_unreachable", message: "The server can't be reached." },
      }),
    };
  }
}

export function refreshOnce(refreshToken: string): Promise<RefreshResult> {
  const now = Date.now();
  for (const [token, entry] of recent) {
    if (entry.until <= now) recent.delete(token);
  }

  const existing = recent.get(refreshToken);
  if (existing) return existing.result;

  const entry: Entry = { result: callRefresh(refreshToken), until: Infinity };
  recent.set(refreshToken, entry);
  void entry.result.then((result) => {
    if (result.kind === "ok") entry.until = Date.now() + REUSE_WINDOW_MS;
    else recent.delete(refreshToken);
  });
  return entry.result;
}

/**
 * The new pair a refresh with this token produced (or is producing right now) on
 * this server, within the reuse window. Logout uses it to revoke that pair too.
 */
export async function rotatedFrom(refreshToken: string): Promise<TokenPair | null> {
  const entry = recent.get(refreshToken);
  if (!entry) return null;
  const result = await entry.result;
  return result.kind === "ok" ? result.tokens : null;
}

/** Refresh tokens logged out a moment ago: a request still using one must not revive the session. */
const loggedOut = new Map<string, number>();

export function markLoggedOut(tokens: string[]): void {
  const now = Date.now();
  for (const [token, until] of loggedOut) {
    if (until <= now) loggedOut.delete(token);
  }
  for (const token of tokens) loggedOut.set(token, now + REUSE_WINDOW_MS);
}

export function isLoggedOut(refreshToken: string): boolean {
  return (loggedOut.get(refreshToken) ?? 0) > Date.now();
}


