import { NextResponse, type NextRequest } from "next/server";

import { SESSION_COOKIE, verifySession } from "@/lib/session";

const PORTAL_PREFIXES = [
  "/owner",
  "/trainer",
  "/member",
  "/dashboard",
  "/admin",
  "/superadmin",
];
const AUTH_PAGES = ["/login", "/signup"];

/**
 * Runs before every page request. Optimistic redirects only: signed-out users
 * away from portals, signed-in users away from login/signup. Real
 * authorization (roles, token version, active account) is in src/lib/auth.ts.
 */
export async function proxy(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const isSignedIn = Boolean(await verifySession(token));
  const { pathname } = request.nextUrl;

  const redirectTo = (path: string) => {
    const url = request.nextUrl.clone();
    url.pathname = path;
    url.search = "";
    const res = NextResponse.redirect(url);
    if (token && !isSignedIn) res.cookies.delete(SESSION_COOKIE); // expired/forged
    return res;
  };

  if (!isSignedIn && PORTAL_PREFIXES.some((p) => pathname.startsWith(p))) {
    return redirectTo("/login");
  }
  if (isSignedIn && AUTH_PAGES.includes(pathname)) {
    return redirectTo("/dashboard");
  }
  return NextResponse.next();
}

export const config = {
  // Skip static files and images.
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|pwa-icon/|apple-icon|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
