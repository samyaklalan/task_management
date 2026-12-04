import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { REFRESH_COOKIE, callBackend, clearAuthCookies, rejectNonJson } from "@/lib/server/backend";

/**
 * AUTH-4: revoke this session's refresh token, then drop both cookies. 204.
 * JSON content type required, so another site can't log the user out with a form.
 */
export async function POST(request: Request) {
  const rejected = rejectNonJson(request);
  if (rejected) return rejected;

  const refreshToken = (await cookies()).get(REFRESH_COOKIE)?.value;
  if (refreshToken) {
    await callBackend("/auth/logout", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ refresh_token: refreshToken }),
    });
  }
  const response = new NextResponse(null, { status: 204 });
  clearAuthCookies(response);
  return response;
}