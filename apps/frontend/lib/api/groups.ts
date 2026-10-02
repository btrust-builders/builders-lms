import "server-only";
import { cache } from "react";
import { nullOn404, serverFetch } from "@/lib/api-client";
import { toLearnerPage } from "@/lib/api/learners";
import { getAuthCookie } from "@/lib/auth";
import type { GroupDetail, GroupRow } from "@/lib/types/groups";
import type { CohortGroupResponse, LearnerPageResponse } from "@builders-lms/api-types";

/**
 * Groups, from the backend. `memberCount` arrives counted; the card's fill
 * label and tone are still derived from it in `lib/group-display.ts`.
 *
 * No mapper: `CohortGroupResponse` already is a `GroupRow`, and the
 * assignment below is the compile-time check that the two stay in step.
 */

const groupPath = (slug: string, rest = "") => `/groups/${encodeURIComponent(slug)}${rest}`;

/**
 * Every group. Unfiltered — the index filters by its cohort tab, so an
 * unknown `?cohort=` falls back to All without a second request.
 */
export const listGroups = cache(async function listGroups(): Promise<GroupRow[]> {
  return serverFetch<CohortGroupResponse[]>("/groups", { token: await getAuthCookie() });
});

/**
 * The detail page: header plus one page of members. Only a 404 becomes
 * `null`; the server clamps the page and echoes it.
 */
export const getGroupDetail = cache(async function getGroupDetail(
  slug: string,
  page: number,
): Promise<GroupDetail | null> {
  const token = await getAuthCookie();
  const both = await nullOn404(
    Promise.all([
      serverFetch<CohortGroupResponse>(groupPath(slug), { token }),
      serverFetch<LearnerPageResponse>(groupPath(slug, `/members?page=${page}`), { token }),
    ]),
  );
  if (!both) return null;
  const [group, roster] = both;
  return { group, roster: toLearnerPage(roster) };
});
