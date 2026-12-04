import "server-only";

import { NextResponse } from "next/server";

/**
 * Server-only helpers for the BFF (docs/api.md section 14.1).
 * The browser never sees a token: both live in httpOnly cookies that only
 * this Next.js server reads and forwards to FastAPI as a Bearer header.
 */

export const ACCESS_COOKIE = "tm_access";
export const REFRESH_COOKIE = "tm_refresh";

export function backendUrl(path: string): string {
  const base = process.env.API_BASE_URL ?? "http://127.0.0.1:8000/api/v1";
  return `${base.replace(/\/$/, "")}${path}`;
}

export interface TokenPair {
  access_token: string;
  expires_in: number;
  refresh_token: string;
  refresh_expires_in: number;
}

const cookieBase = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
};

export function setAuthCookies(response: NextResponse, tokens: TokenPair): void {
  response.cookies.set(ACCESS_COOKIE, tokens.access_token, {
    ...cookieBase,
    maxAge: tokens.expires_in,
  });
  response.cookies.set(REFRESH_COOKIE, tokens.refresh_token, {
    ...cookieBase,
    maxAge: tokens.refresh_expires_in,
  });
}

export function clearAuthCookies(response: NextResponse): void {
  response.cookies.set(ACCESS_COOKIE, "", { ...cookieBase, maxAge: 0 });
  response.cookies.set(REFRESH_COOKIE, "", { ...cookieBase, maxAge: 0 });
}

/**
 * CSRF guard for every write (docs/api.md 14.1: JSON-only bodies).
 * A cross-site <form> can only send urlencoded, multipart or text/plain, and a
 * cross-site fetch with a JSON content type needs a CORS preflight that this
 * server never allows. Without this check, a text/plain form could post a
 * JSON-looking body to /api/auth/login and log the victim into the attacker's
 * account (login CSRF), because the BFF would forward it as JSON.
 * Returns a 415 response to send back, or null when the request is fine.
 */
export function rejectNonJson(request: Request): NextResponse | null {
  const mediaType = request.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  if (mediaType === "application/json") return null;
  return NextResponse.json(
    {
      error: {
        code: "unsupported_media_type",
        message: "Send the request as JSON (Content-Type: application/json).",
      },
    },
    { status: 415 },
  );
}

/** Calls FastAPI; network failures become a 502 in the API's own error shape. */
export async function callBackend(
  path: string,
  init: RequestInit & { token?: string },
): Promise<Response> {
  const headers = new Headers(init.headers);
  if (init.token) headers.set("Authorization", `Bearer ${init.token}`);
  try {
    return await fetch(backendUrl(path), { ...init, headers, cache: "no-store" });
  } catch {
    return Response.json(
      {
        error: {
          code: "backend_unreachable",
          message: "The server can't be reached. Check that the backend is running.",
        },
      },
      { status: 502 },
    );
  }
}

/** Passes a FastAPI response through unchanged (status, JSON body, request id). */
export async function relay(upstream: Response): Promise<NextResponse> {
  const headers = new Headers();
  const requestId = upstream.headers.get("x-request-id");
  if (requestId) headers.set("x-request-id", requestId);
  if (upstream.status === 204 || upstream.status === 304) {
    return new NextResponse(null, { status: upstream.status, headers });
  }
  headers.set("content-type", upstream.headers.get("content-type") ?? "application/json");
  return new NextResponse(await upstream.text(), { status: upstream.status, headers });
}