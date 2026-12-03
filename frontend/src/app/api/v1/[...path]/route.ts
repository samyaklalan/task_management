import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";

import {
  ACCESS_COOKIE,
  REFRESH_COOKIE,
  callBackend,
  clearAuthCookies,
  relay,
  setAuthCookies,
  type TokenPair,
} from "@/lib/server/backend";

/**
 * BFF proxy (docs/api.md 14.1): /api/v1/<path> → FastAPI /api/v1/<path>.
 *
 * - Adds `Authorization: Bearer <access cookie>`.
 * - Access token missing or expired: refreshes once with the refresh cookie
 *   (AUTH-3), stores the new pair and retries the request once.
 * - Another tab rotated the refresh token a moment ago (409 token_already_rotated):
 *   the browser already holds the newer cookie, so we answer `x-auth-retry: 1`
 *   and the client repeats the request.
 */

type RefreshResult =
  | { kind: "ok"; tokens: TokenPair }
  | { kind: "retry" }
  | { kind: "expired" };

async function refresh(refreshToken: string): Promise<RefreshResult> {
  const upstream = await callBackend("/auth/refresh", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ refresh_token: refreshToken }),
  });
  if (upstream.ok) return { kind: "ok", tokens: (await upstream.json()) as TokenPair };
  if (upstream.status === 409) return { kind: "retry" };
  return { kind: "expired" };
}

function sessionExpired(): NextResponse {
  const response = NextResponse.json(
    { error: { code: "not_authenticated", message: "Your session has ended. Please log in again." } },
    { status: 401 },
  );
  clearAuthCookies(response);
  return response;
}

function retryWithNewerCookie(): NextResponse {
  return NextResponse.json(
    { error: { code: "token_already_rotated", message: "Please retry." } },
    { status: 409, headers: { "x-auth-retry": "1" } },
  );
}

async function handle(request: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  const { path } = await ctx.params;
  const target = `/${path.map(encodeURIComponent).join("/")}${request.nextUrl.search}`;
  const jar = await cookies();
  let accessToken = jar.get(ACCESS_COOKIE)?.value;
  const refreshToken = jar.get(REFRESH_COOKIE)?.value;

  // Read the body once: it may be sent twice (before and after a refresh).
  const hasBody = !["GET", "HEAD"].includes(request.method);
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
    const result = await refresh(refreshToken);
    if (result.kind === "retry") return retryWithNewerCookie();
    if (result.kind === "expired") return sessionExpired();
    newTokens = result.tokens;
    accessToken = newTokens.access_token;
  }

  let upstream = await send(accessToken);

  if (upstream.status === 401 && refreshToken && !newTokens) {
    const result = await refresh(refreshToken);
    if (result.kind === "retry") return retryWithNewerCookie();
    if (result.kind === "expired") return sessionExpired();
    newTokens = result.tokens;
    upstream = await send(newTokens.access_token);
  }

  const response = await relay(upstream);
  if (newTokens) setAuthCookies(response, newTokens);
  return response;
}

export const GET = handle;
export const POST = handle;
export const PUT = handle;
export const PATCH = handle;
export const DELETE = handle;