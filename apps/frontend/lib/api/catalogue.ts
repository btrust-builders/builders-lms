import "server-only";
import { serverFetch } from "@/lib/api-client";
import type { SelectOption } from "@/lib/options";
import type { PathwayOptionResponse } from "@builders-lms/api-types";

/**
 * The published pathways, as the onboarding picker's options — the public
 * `GET /catalogue/pathways`, so no token: onboarding runs before an account
 * exists. Throws `ApiError`; the page decides what a failure looks like.
 */
export async function listPathwayOptions(): Promise<SelectOption[]> {
  const rows = await serverFetch<PathwayOptionResponse[]>("/catalogue/pathways");
  return rows.map((row) => ({ value: row.slug, label: row.title }));
}
