import { NextResponse, type NextRequest } from "next/server";

/**
 * Page guard. A visitor without a session cookie is sent to /login before any
 * page renders; a signed-in visitor opening /login or /register goes to the app.
 * This only decides where to send the browser: FastAPI still checks every request.
 */

const REFRESH_COOKIE = "tm_refresh";
// Signed-in visitors skip these; forgot/reset password stay open to everyone
// (invited people set their password before they can sign in).
const AUTH_PAGES = ["/login", "/register"];
const PUBLIC_PAGES = [...AUTH_PAGES, "/forgot-password", "/reset-password"];

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const signedIn = request.cookies.has(REFRESH_COOKIE);
  const isPublic = PUBLIC_PAGES.some((page) => pathname === page || pathname.startsWith(`${page}/`));

  if (!signedIn && !isPublic) {
    const login = new URL("/login", request.url);
    if (pathname !== "/") login.searchParams.set("next", `${pathname}${search}`);
    return NextResponse.redirect(login);
  }
  if (signedIn && (pathname === "/" || AUTH_PAGES.includes(pathname))) {
    return NextResponse.redirect(new URL("/projects", request.url));
  }
  return NextResponse.next();
}

export const config = {
  // Pages only: not the BFF routes, Next.js assets or files with an extension.
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico|.*\\..*).*)"],
};