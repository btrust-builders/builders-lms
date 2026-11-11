import "server-only";
import { revalidatePath } from "next/cache";
import { ApiError, ApiFailure, serverFetch } from "@/lib/api-client";
import { getAuthCookie } from "@/lib/auth";
import logger, { toError } from "@/lib/logger";
import { requireAdmin } from "@/lib/session";
import type { ActionState } from "@/lib/types/action-state";

/**
 * The one shape for a write — shared by the pathway, cohort and group actions,
 * which each used to carry a copy, and the faculty flag.
 *
 * NOT a `"use server"` module: these are plain helpers the action modules
 * call, and a `"use server"` file may only export async actions — which would
 * make every helper here a public POST endpoint.
 */

export const seg = encodeURIComponent;

/**
 * Guard, call, map the failure, revalidate on success only.
 *
 * Guards itself — a server action is its own POST entry point, and a write
 * that forgot the guard would be an open endpoint; `requireUser` is
 * React-`cache`d, so a caller that also guards pays nothing for it.
 *
 * `gone` is the message for a 404, which always means someone else removed
 * the thing between the page rendering and the click — worth saying plainly
 * rather than "something went wrong". Pass a map instead when other statuses
 * mean something the admin should hear too — a 409 "already connected", a
 * cover's 400 and 413; a 409 that belongs against a form field is the
 * caller's to map.
 *
 * `revalidate` runs on success, and on a 409: a conflict means the record
 * moved on under this screen (another reviewer decided first, a status
 * changed), so the re-render shows what it is now instead of leaving a form
 * live for a write that can never succeed. Any other failure changed nothing,
 * and evicting the router cache for it would only cost a re-render. A caller that passes none — the lecture
 * autosave — does not revalidate, enforced by the call site.
 *
 * `guard` is the role the write needs — admin unless a faculty action says
 * otherwise; it runs first either way.
 */
export async function mutate(
  path: string,
  init: RequestInit,
  gone: string | { 404: string } & Partial<Record<number, string>>,
  revalidate?: () => void,
  guard: () => Promise<unknown> = requireAdmin,
): Promise<ActionState> {
  await guard();
  const messages: Partial<Record<number, string>> = typeof gone === "string" ? { 404: gone } : gone;
  try {
    await serverFetch<unknown>(path, { ...init, token: await getAuthCookie() });
    revalidate?.();
    return null;
  } catch (error) {
    if (error instanceof ApiError) {
      if (error.status === 409) revalidate?.();
      const message = messages[error.status];
      if (message) return { error: message };
    }
    // An API failure was logged by serverFetch, with its request id. What is
    // left — a throw from `revalidate`, say — never reached the API.
    if (!(error instanceof ApiFailure)) logger.error({ err: toError(error), path }, "write failed");
    return { error: "Something went wrong. Try again." };
  }
}

/**
 * Every screen that renders enrolment rows, or a figure counted from them:
 * the pathway detail (roster, Breakout Groups counts), the cohort grid
 * (`enrolled`) and detail, the groups index (member counts) and detail.
 *
 * One list for every enrolment write, wherever it was made. Each feature used
 * to revalidate its own screens, so a suspend from the cohort page left the
 * pathway roster stale, and a removal from a pathway left cohort and group
 * counts stale. Route patterns, so every `?page=` form goes.
 *
 * The pathway detail by `layout`, not `page`: a page pattern must name the
 * page file, route group included (`[id]/(index)/`), and silently matches
 * nothing once that drifts. Everything under `[id]` carries the layout tag.
 */
export function revalidateEnrolments() {
  revalidatePath("/admin/pathways/[id]", "layout");
  revalidatePath("/admin/cohorts");
  revalidatePath("/admin/cohorts/[id]", "page");
  revalidatePath("/admin/groups");
  revalidatePath("/admin/groups/[id]", "page");
}

/**
 * Every screen that shows a cohort record or a cohort count: the grid and
 * detail, the groups index's tab bar, and the dashboard and users page.
 */
export function revalidateCohorts() {
  revalidatePath("/admin/cohorts");
  revalidatePath("/admin/cohorts/[id]", "page");
  revalidatePath("/admin/groups");
  revalidatePath("/admin");
  revalidatePath("/admin/users");
}
