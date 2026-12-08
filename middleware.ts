import { NextRequest, NextResponse } from "next/server";
import { getSessionCookie } from "better-auth/cookies";

/**
 * Sends visitors without a session cookie to /sign-in. This is only a quick
 * cookie check; every data API route verifies the session itself (lib/api-auth.ts).
 */
export function middleware(request: NextRequest) {
  if (getSessionCookie(request)) return NextResponse.next();
  const url = new URL("/sign-in", request.url);
  const next = request.nextUrl.pathname + request.nextUrl.search;
  if (next !== "/") url.searchParams.set("next", next);
  return NextResponse.redirect(url);
}

export const config = {
  // Every page except the sign-in page, API routes (they answer 401 themselves),
  // Next.js internals and static files.
  matcher: ["/((?!sign-in|api|_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|svg|ico|woff2?)$).*)"],
};
