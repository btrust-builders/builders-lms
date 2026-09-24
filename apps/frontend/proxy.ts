import { NextRequest, NextResponse } from "next/server";
import { AUTH_COOKIE } from "@/lib/constants";

// Cheap edge check for a cookie's presence only. The real gate — validating
// the token and reading roles — lives in app/admin/layout.tsx, because the
// proxy cannot verify a JWT.
const protectedRoutes = ["/dashboard", "/admin"];
// Redirect away from these when already signed in. An exact-match set, not a
// prefix list: `startsWith("/login")` would also catch `/login-anything`.
// Deliberately absent: /forgot-password/* (a signed-in user may still reset)
// and /set-password (an invited user may arrive holding a stale cookie).
const guestOnlyRoutes = new Set(["/login", "/register"]);

export function proxy(req: NextRequest) {
  const path = req.nextUrl.pathname;
  const token = req.cookies.get(AUTH_COOKIE)?.value;

  const isProtectedRoute = protectedRoutes.some((route) =>
    path.startsWith(route)
  );
  const isGuestOnlyRoute = guestOnlyRoutes.has(path);

  if (isProtectedRoute && !token) {
    return NextResponse.redirect(new URL("/login", req.nextUrl));
  }

  if (isGuestOnlyRoute && token) {
    // "/" resolves the right section from the user's roles. The proxy cannot:
    // it holds an opaque cookie and cannot read them.
    return NextResponse.redirect(new URL("/", req.nextUrl));
  }

  return NextResponse.next();
}

export const config = {
  // Static assets are excluded so the onboarding artwork does not run through
  // the proxy on every request.
  matcher: [
    "/((?!api|_next/static|_next/image|.*\\.(?:png|jpe?g|svg|webp|avif|ico)$).*)",
  ],
};
