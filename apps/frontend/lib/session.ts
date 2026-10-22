import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { getAuthCookie } from "@/lib/auth";
import { serverFetch, ApiError } from "@/lib/api-client";
import type { UserResponse } from "@builders-lms/api-types";
import type { UserRole } from "@/lib/validation/admin-options";

// `roles` is `string[]` on the wire, so each literal is checked against
// USER_ROLES (lib/validation/admin-options.ts, which mirrors the database's
// users_roles_valid): a renamed or misspelt role is a compile error here, not a
// gate that silently stops matching.
const isAdmin = (user: UserResponse) => user.roles.includes("admin" satisfies UserRole);
export const isFaculty = (user: UserResponse) =>
  user.roles.includes("faculty" satisfies UserRole);

/**
 * Where a user belongs after signing in. Admins get the admin section;
 * everyone else gets /dashboard. An admin can still visit /dashboard directly —
 * this only decides the default landing page.
 *
 * Faculty need no branch of their own: the faculty app lives under
 * /dashboard, which renders it for faculty and the student view for everyone
 * else. If a role ever gains a different root, this becomes an
 * ordered list rather than a second ternary, so the precedence is stated
 * rather than implied.
 */
export const landingPath = (user: UserResponse) =>
  isAdmin(user) ? "/admin" : "/dashboard";

/**
 * Resolve the signed-in user, or redirect to /login.
 *
 * Validates the token against the API rather than trusting the cookie's mere
 * presence, and clears a stale cookie on the way out. Call this from a layout
 * so a whole section is protected by construction instead of page by page.
 *
 * Wrapped in React's `cache` so a layout and the page beneath it share one
 * /auth/me round trip per request instead of making two.
 */
export const requireUser = cache(async function requireUser(): Promise<UserResponse> {
  const token = await getAuthCookie();
  if (!token) redirect("/login");

  try {
    return await serverFetch<UserResponse>("/auth/me", { token });
  } catch (e) {
    // Only a rejected token means the cookie is stale. A timeout or a 500 says
    // the API is unwell, not that the session is invalid — clearing the cookie
    // there would sign everyone out whenever the backend hiccups. Cleared by a
    // route handler, because a server component cannot write cookies.
    if (e instanceof ApiError && (e.status === 401 || e.status === 403)) {
      redirect("/session-expired");
    }
    redirect("/login");
  }
});

/**
 * As requireUser, but also requires the admin role.
 *
 * Call this from every admin **page**, not only from the section layout —
 * see the note on app/admin/layout.tsx for why a layout cannot enforce it.
 */
export async function requireAdmin(): Promise<UserResponse> {
  const user = await requireUser();
  // Not an error page: a signed-in non-admin simply has no business here, so
  // send them wherever they do belong.
  if (!isAdmin(user)) redirect(landingPath(user));
  return user;
}

/**
 * As requireUser, but also requires the faculty role.
 *
 * Like requireAdmin, call it from every faculty page. /dashboard itself is the
 * exception: it serves students too, so it branches on `isFaculty` instead
 * of redirecting — a student sent to landingPath from there would loop.
 */
export async function requireFaculty(): Promise<UserResponse> {
  const user = await requireUser();
  if (!isFaculty(user)) redirect(landingPath(user));
  return user;
}
