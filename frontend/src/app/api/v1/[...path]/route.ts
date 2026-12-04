import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";

import {
  ACCESS_COOKIE,
  REFRESH_COOKIE,
  callBackend,
  clearAuthCookies,
  rejectNonJson,
  relay,
  setAuthCookies,
  type TokenPair,
} from "@/lib/server/backend";
import { isLoggedOut, refreshOnce, type RefreshResult } from "@/lib/server/refresh";

/**
 * BFF proxy (docs/api.md 14.1): /api/v1/<path> → FastAPI /api/v1/<path>.
 *
 * - Adds `Authorization: Bearer <access cookie>`.
 * - Access token missing or expired: refreshes with the refresh cookie (AUTH-3),
 *   retries the request once and sets the new cookies on the response.
 *   Concurrent requests with the same refresh token share one AUTH-3 call
 *   (see lib/server/refresh.ts), so each of them gets the new cookies.
 * - Refresh fails: only a 401 from AUTH-3 ends the session (401 to the browser,
 *   cookies cleared). Any other error, such as the backend being down, is passed
 *   on with its request id and the cookies are kept.
 * - Writes (POST, PUT, PATCH, DELETE) must be sent as JSON, otherwise 415 (CSRF guard).
 * - A session logged out a moment ago stays logged out: a request still carrying its
 *   cookie, or one that was refreshing during the logout, gets 401 and cleared cookies.
 */

function sessionExpired(): NextResponse {
  const response = NextResponse.json(
    { error: { code: "not_authenticated", message: "Your session has ended. Please log in again." } },
    { status: 401 },
  );
  clearAuthCookies(response);
  return response;
}

function refreshFailed(result: Exclude<RefreshResult, { kind: "ok" }>): NextResponse {
  if (result.kind === "failed") {
    const headers = new Headers({ "content-type": "application/json" });
    if (result.requestId) headers.set("x-request-id", result.requestId);
    return new NextResponse(result.body, { status: result.status, headers });
  }
  if (result.kind === "retry") {
    // Rotated outside our shared window (e.g. this server restarted): the client
    // repeats the request once, in case its newer cookie has arrived meanwhile.
    return NextResponse.json(
      { error: { code: "token_already_rotated", message: "Please retry." } },
      { status: 409, headers: { "x-auth-retry": "1" } },
    );
  }
  return sessionExpired();
}

async function handle(request: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  const hasBody = !["GET", "HEAD"].includes(request.method);
  if (hasBody) {
    const rejected = rejectNonJson(request);
    if (rejected) return rejected;
  }

  const { path } = await ctx.params;
  const target = `/${path.map(encodeURIComponent).join("/")}${request.nextUrl.search}`;
  const jar = await cookies();
  let accessToken = jar.get(ACCESS_COOKIE)?.value;
  const refreshToken = jar.get(REFRESH_COOKIE)?.value;
  if (refreshToken && isLoggedOut(refreshToken)) return sessionExpired();

  // Read the body once: it may be sent twice (before and after a refresh).
  const body = hasBody ? await request.text() : undefined;
  const send = (token?: string) =>
    callBackend(target, {
      method: request.method,
      headers: body ? { "content-type": "application/json" } : undefined,
      body: body || undefined,
      token,
    });

  let newTokens: TokenPair | undefined;
  if (!accessToken && refreshToken) {
    const result = await refreshOnce(refreshToken);
    if (result.kind !== "ok") return refreshFailed(result);
    newTokens = result.tokens;
    accessToken = newTokens.access_token;
  }

  let upstream = await send(accessToken);

  if (upstream.status === 401 && refreshToken && !newTokens) {
    const result = await refreshOnce(refreshToken);
    if (result.kind !== "ok") return refreshFailed(result);
    newTokens = result.tokens;
    upstream = await send(newTokens.access_token);
  }

  // Logged out while this request was refreshing: don't put the session back.
  if (newTokens && refreshToken && isLoggedOut(refreshToken)) return sessionExpired();

  const response = await relay(upstream);
  if (newTokens) setAuthCookies(response, newTokens);
  return response;
}

export const GET = handle;
export const POST = handle;
export const PUT = handle;
export const PATCH = handle;
export const DELETE = handle;
