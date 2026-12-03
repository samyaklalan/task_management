import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { REFRESH_COOKIE, callBackend, clearAuthCookies } from "@/lib/server/backend";

/** AUTH-4: revoke this session's refresh token, then drop both cookies. Always 204. */
export async function POST() {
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