import "server-only";

import { NextResponse } from "next/server";

import { callBackend, rejectNonJson, relay, setAuthCookies, type TokenPair } from "./backend";

/**
 * Login and register both answer with tokens + the user (AUTH-1, AUTH-2).
 * The tokens go into httpOnly cookies; the browser only gets the user.
 */
export async function startSession(path: string, request: Request): Promise<NextResponse> {
  const rejected = rejectNonJson(request);
  if (rejected) return rejected;

  const upstream = await callBackend(path, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: await request.text(),
  });
  if (!upstream.ok) return relay(upstream);

  const data = (await upstream.json()) as TokenPair & { user: unknown };
  const response = NextResponse.json({ user: data.user }, { status: upstream.status });
  response.headers.set("cache-control", "no-store");
  setAuthCookies(response, data);
  return response;
}