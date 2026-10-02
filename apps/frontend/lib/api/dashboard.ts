import "server-only";
import { cache } from "react";
import { serverFetch } from "@/lib/api-client";
import { getAuthCookie } from "@/lib/auth";
import type { DashboardResponse } from "@builders-lms/api-types";

/**
 * The admin dashboard's figures, every one counted from `enrolments` with the
 * pathway detail's definitions — see `handlers::dashboard`. Counts only; the
 * page derives the shares it prints.
 *
 * Throws `ApiError`; the page shows "—" per tile on a failure.
 */
export const getDashboard = cache(async function getDashboard(): Promise<DashboardResponse> {
  return serverFetch<DashboardResponse>("/dashboard", { token: await getAuthCookie() });
});
