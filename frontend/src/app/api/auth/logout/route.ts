import { cookies } from "next/headers";
import { NextResponse } from "next/server";

import { REFRESH_COOKIE, callBackend, clearAuthCookies, rejectNonJson } from "@/lib/server/backend";
import { markLoggedOut, rotatedFrom } from "@/lib/server/refresh";

/**
 * AUTH-4: revoke this session's refresh token (and the one a concurrent refresh
 * just made from it), then drop both cookies. 204.
 * JSON content type required, so another site can't log the user out with a form.
 */
export async function POST(request: Request) {
  const rejected = rejectNonJson(request);
  if (rejected) return rejected;

  const refreshToken = (await cookies()).get(REFRESH_COOKIE)?.value;
  if (refreshToken) {
    // Another request may be refreshing with this token right now. Its response would
    // put new cookies back after this one clears them, so revoke that new token too.
    const rotated = await rotatedFrom(refreshToken);
    const tokens = rotated ? [refreshToken, rotated.refresh_token] : [refreshToken];
    markLoggedOut(tokens);
    await Promise.all(
      tokens.map((token) =>
        callBackend("/auth/logout", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ refresh_token: token }),
        }),
      ),
    );
  }
  const response = new NextResponse(null, { status: 204 });
  clearAuthCookies(response);
  return response;
}
