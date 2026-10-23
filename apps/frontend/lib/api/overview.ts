import "server-only";
import { cache } from "react";
import { narrowed } from "@/lib/api/narrowed";
import { scopedPath, serverFetch, type ReadScope } from "@/lib/api-client";
import { getAuthCookie } from "@/lib/auth";
import {
  externalLinkActionLabel,
  groupScheduleLabel,
  sessionTimingLabel,
  shortDateLabel,
} from "@/lib/pathway-display";
import { FACULTY_STATUSES } from "@/lib/validation/faculty-options";
import type { PathwayOverview } from "@/lib/types/pathways";
import { EXTERNAL_LINK_KINDS, type EngagementMode } from "@/lib/validation/pathway-options";
import type { FacultyResponse, OverviewResponse } from "@builders-lms/api-types";
import type { FacultyPerson } from "@/lib/types/faculty";

/**
 * The pathway detail page's Overview tab, from the backend.
 *
 * One request for the whole tab rather than one per card: the tab renders all
 * of it at once, and the page already fetches per tab.
 *
 * `mode` is the REQUESTED one; the backend resolves it against what the
 * pathway offers and echoes the mode it used, so a self-paced-only pathway
 * reached without `?mode=` costs one request rather than a guess and a retry.
 *
 * Everything the fixture stored as a DISPLAY STRING is rendered here instead —
 * a session's timing line, a group's schedule, a link's button caption, a
 * faculty member's "24-6-2026". The wire carries the structured values those
 * are composed from. Which card draws what is the tab component's call, not
 * this mapper's: it passes every collection through.
 *
 * `scope: "faculty"` reads the pathway-level part from one of the caller's own
 * pathways: `breakoutGroups` and `faculty` come back empty (only the admin
 * Overview draws them; the faculty teaching team is on `getMyPathway`).
 */
export const getOverview = cache(async function getOverview(
  slug: string,
  mode: EngagementMode,
  scope: ReadScope = "admin",
): Promise<PathwayOverview> {
  const token = await getAuthCookie();
  const dto = await serverFetch<OverviewResponse>(
    scopedPath(
      scope,
      `/pathways/${encodeURIComponent(slug)}/overview?mode=${encodeURIComponent(mode)}`,
    ),
    { token },
  );
  return toOverview(dto);
});

function toOverview(dto: OverviewResponse): PathwayOverview {
  return {
    objectives: dto.objectives,
    eligibility: dto.eligibility,

    externalLinks: dto.externalLinks.map((link) => ({
      id: link.id,
      title: link.title,
      handle: link.handle,
      actionLabel: externalLinkActionLabel(
        narrowed("external-link", link.id, "kind", link.kind, EXTERNAL_LINK_KINDS, "other"),
      ),
    })),

    sessions: dto.sessions.map((session) => ({
      id: session.id,
      title: session.title,
      timing: sessionTimingLabel(session),
    })),

    breakoutGroups: dto.groups.map((group) => ({
      id: group.id,
      name: group.name,
      // Counted from `enrolments.homegroup` server-side, not stored.
      learners: group.learners,
      schedule: groupScheduleLabel(group),
    })),

    faculty: dto.faculty.map((person) => toFacultyPerson(person, "faculty")),
  };
}

/**
 * A faculty assignment as both cards draw it — the pathway Overview's and the
 * cohort's. `entity` labels the `narrowed` warning with where it came from.
 */
export function toFacultyPerson(dto: FacultyResponse, entity: string): FacultyPerson {
  return {
    id: dto.id,
    name: dto.name,
    handle: dto.handle,
    role: dto.role,
    status: narrowed(entity, dto.id, "status", dto.status, FACULTY_STATUSES, "Active"),
    addedOn: shortDateLabel(dto.addedOn),
  };
}
