import { getSessionCookie } from "better-auth/cookies";
import { NextResponse, type NextRequest } from "next/server";

/** Pages anyone may open: signing in, and following an invite or reset link. */
const PUBLIC_PATHS = ["/sign-in", "/invite/", "/reset/", "/api/auth/"];

export function isPublicPath(pathname: string): boolean {
  return PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(p));
}

/**
 * Quick first gate: no sign-in cookie means straight to the sign-in page.
 * A cookie can be faked, so every page, action and API route also checks the
 * session on the server (lib/auth/session.ts).
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  if (isPublicPath(pathname) || getSessionCookie(request)) {
    // Lets the server send the user back here after unlocking with the PIN.
    const forwarded = new Headers(request.headers);
    forwarded.set("x-pathname", pathname + search);
    return NextResponse.next({ request: { headers: forwarded } });
  }

  // API calls get a plain answer instead of a page.
  if (pathname.startsWith("/api/")) return Response.json({ error: "Sign in first" }, { status: 401 });

  const signIn = new URL("/sign-in", request.url);
  if (pathname !== "/") signIn.searchParams.set("next", pathname + search);
  return NextResponse.redirect(signIn);
}

export const config = {
  // Skip Next.js files, icons, the manifest and robots.txt.
  matcher: ["/((?!_next/|icons/|brand/|favicon|icon|apple-icon|manifest|robots).*)"],
};
