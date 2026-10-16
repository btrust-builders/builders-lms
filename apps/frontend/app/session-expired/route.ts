import { redirect } from "next/navigation";
import { clearAuthCookie } from "@/lib/auth";

/**
 * Where `requireUser` sends a visitor whose token the API rejected. Only a
 * route handler or server action may write cookies, so the page that found out
 * cannot clear it; and /login is guest-only in `proxy.ts`, so a kept cookie
 * would bounce the visitor back round.
 *
 * `redirect()`, not `NextResponse.redirect(new URL(…, req.nextUrl))`: here
 * `nextUrl` is built from the bind address, not the Host header, so behind
 * Railway's proxy that would point at `0.0.0.0`.
 */
export async function GET() {
  await clearAuthCookie();
  redirect("/login");
}
