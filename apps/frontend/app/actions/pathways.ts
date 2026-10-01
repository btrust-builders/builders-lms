"use server";

import { revalidatePath } from "next/cache";
import { ApiError, serverFetch } from "@/lib/api-client";
import { toPathway } from "@/lib/api/pathways";
import { getAuthCookie } from "@/lib/auth";
import type { PathwayResponse } from "@builders-lms/api-types";
import {
  addExternalLink,
  addPathway,
  addWeekItem,
  deleteLearner,
  deleteLearners,
  deleteWeek,
  deleteWeekItem,
  duplicateWeek,
  duplicateWeekItem,
  learnersForExport,
  publishPathway,
  saveWeekItemBlocks,
  setLearnerStatus,
  type ExternalLinkKind,
} from "@/lib/mock/pathways";
import { learnerCsv } from "@/lib/csv";
import { requireAdmin } from "@/lib/session";
import type { Block, WeekItem } from "@/lib/types/pathways";
import {
  MODES_FOR_CHOICE,
  asEngagementMode,
  type EngagementChoice,
} from "@/lib/validation/pathway-options";
import { createPathwaySchema, type CreatePathwayValues } from "@/lib/validation/pathways";

/**
 * The Create Pathway action's own result type, rather than the shared
 * `ActionState`.
 *
 * Two reasons it differs. It has to hand a slug back: the success screen links
 * to the new pathway twice, and collision handling means the client cannot work
 * the slug out for itself. And `ActionState.fieldErrors` would be dead weight —
 * `z.flattenError` keys on the first path segment only, so an error at
 * `weeks[3].items[1].title` collapses to an opaque `weeks` entry, and the
 * Review step it would render on has no fields to attach anything to.
 *
 * It returns the raw failure `path` rather than a wizard step: mapping a path
 * to a route is the wizard's own knowledge, and lives in `wizard-steps.ts`.
 */
export type CreatePathwayState =
  { ok: true; slug: string } | { ok: false; error: string; path: readonly PropertyKey[] } | null;

/**
 * Create a pathway from the wizard draft — Figma 12489:83972.
 *
 * Takes the draft as a typed payload rather than `FormData`. The wizard is
 * JS-only by construction (its draft lives in sessionStorage), so there is no
 * progressive enhancement to preserve, and the alternative — one hidden input
 * holding JSON — means `formText` returns `""` for a missing key and
 * `JSON.parse("")` throws, which is a 500 rather than a validation error.
 *
 * `requireAdmin()` is called here as well as on the page: a server action is
 * its own entry point, reachable by POST without ever rendering the form.
 *
 * The payload is sessionStorage the client handed back, so it is re-validated
 * in full and every id is regenerated here — `getPathwayDetail` matches on id,
 * and ids a client minted are not ours to trust.
 */
export async function createPathway(
  _prev: CreatePathwayState,
  draft: unknown,
): Promise<CreatePathwayState> {
  await requireAdmin();

  const parsed = createPathwaySchema.safeParse(draft);
  if (!parsed.success) {
    // `issues` is never empty on a failed parse.
    const issue = parsed.error.issues[0];
    return { ok: false, error: issue.message, path: issue.path };
  }

  const values = parsed.data;
  const modes = [...MODES_FOR_CHOICE[values.engagement as EngagementChoice]];

  // The backend mints the slug: only the table knows what is taken, and
  // fetch-then-insert would be a race. It also enforces the `new` reservation
  // and returns 409 if a title collides ten ways.
  let created: PathwayResponse;
  try {
    created = await serverFetch<PathwayResponse>("/pathways", {
      method: "POST",
      token: await getAuthCookie(),
      body: JSON.stringify({
        title: values.title,
        description: values.description,
        level: values.level,
        durationWeeks: values.durationWeeks,
        modes,
      }),
    });
  } catch (error) {
    // `path: ["title"]` so `stepOfPath` sends "Go back and fix it" to Details,
    // which is where the title lives and the least-wrong step for anything
    // else.
    return {
      ok: false,
      path: ["title"],
      error:
        error instanceof ApiError && error.status === 409
          ? "A pathway with a very similar title already exists. Try a different title."
          : "Could not create the pathway. Try again.",
    };
  }

  // The row is in the database; the objectives and curriculum are not, because
  // this slice has no table for them. They keep going to the fixture so the
  // detail page the success screen links to still renders what was typed —
  // the alternative is silently discarding three wizard steps of work.
  //
  // `toPathway(created)` rather than the form values: the row is whatever
  // Postgres stored, so nothing here restates `status` or `coverUrl`, which
  // the schema and the handler own.
  //
  // KNOWN LIMITATION, and the asymmetry is the point: the ROW survives a
  // restart, the objectives and curriculum do not (process memory). After a
  // restart the card is still in the grid but /admin/pathways/<slug> 404s,
  // because `getPathwayDetail` only looks in the fixture array. Resolves when
  // the detail page is real.
  addPathway(toPathway(created), {
    objectives: values.objectives,
    weeks: values.weeks.map((week) => ({
      title: week.title,
      description: week.description,
      timing: timingLabel(week),
      items: week.items.map(
        (item): WeekItem => ({
          id: crypto.randomUUID(),
          title: item.title,
          description: item.description,
          // The wizard collects titles; content is added in the editor.
          blocks: [],
        }),
      ),
    })),
  });

  revalidatePath("/admin/pathways");
  return { ok: true, slug: created.slug };
}

/**
 * `CurriculumWeek.timing` is a display string — "12 hours ago", "To be
 * published 7 days after enrolment". The wizard collects a choice and a date or
 * a day count, so it is rendered into that vocabulary here, matching the
 * strings already in the fixtures.
 */
function timingLabel(week: CreatePathwayValues["weeks"][number]) {
  if (!week.scheduled) return "Published on enrolment";
  if (week.publishBy === "days") {
    const days = week.daysAfterEnrolment || "0";
    return `To be published ${days} ${days === "1" ? "day" : "days"} after enrolment`;
  }
  if (!week.date) return "Scheduled";
  const when = [week.date, week.time].filter(Boolean).join(" ");
  return `To be published on ${when}${week.timezoneLabel ? ` ${week.timezoneLabel}` : ""}`;
}

/* ------------------------------------------------------------------------- *
 * Row actions
 *
 * The dropdown menus on the pathway detail screens. Each is the same five
 * beats as `postNotice`: guard, narrow, mutate the fixture, revalidate. They
 * take positional arguments rather than FormData because they are called from
 * a menu item, not submitted from a form — see `createPathway` for the same
 * reasoning at more length.
 *
 * Every one re-guards with `requireAdmin()`: a server action is its own entry
 * point, reachable by POST without ever rendering the page that hosts the menu.
 * ------------------------------------------------------------------------- */

/** Revalidates every view of one pathway — mode and tab are query params. */
const revalidatePathway = (id: string) => revalidatePath(`/admin/pathways/${id}`);

export async function deleteWeekAction(pathwayId: string, weekId: string) {
  await requireAdmin();
  deleteWeek(pathwayId, weekId);
  revalidatePathway(pathwayId);
}

export async function duplicateWeekAction(pathwayId: string, weekId: string) {
  await requireAdmin();
  duplicateWeek(pathwayId, weekId);
  revalidatePathway(pathwayId);
}

export async function addWeekItemAction(pathwayId: string, weekId: string, title: string) {
  await requireAdmin();
  addWeekItem(pathwayId, weekId, title);
  revalidatePathway(pathwayId);
}

export async function deleteWeekItemAction(pathwayId: string, weekId: string, itemId: string) {
  await requireAdmin();
  deleteWeekItem(pathwayId, weekId, itemId);
  revalidatePathway(pathwayId);
}

export async function duplicateWeekItemAction(pathwayId: string, weekId: string, itemId: string) {
  await requireAdmin();
  duplicateWeekItem(pathwayId, weekId, itemId);
  revalidatePathway(pathwayId);
}

export async function addExternalLinkAction(
  pathwayId: string,
  mode: string,
  kind: ExternalLinkKind,
) {
  await requireAdmin();
  addExternalLink(asEngagementMode(mode), kind);
  revalidatePathway(pathwayId);
}

export async function suspendLearnerAction(pathwayId: string, learnerId: string) {
  await requireAdmin();
  setLearnerStatus(learnerId, "suspended");
  revalidatePathway(pathwayId);
}

export async function deleteLearnerAction(pathwayId: string, learnerId: string) {
  await requireAdmin();
  deleteLearner(learnerId);
  revalidatePathway(pathwayId);
}

/**
 * Autosaved by the Content Editor. Takes the whole block list: the editor holds
 * it in React state, so a partial update would need the client and the fixture
 * to agree on ordering, which is exactly what a single write avoids.
 *
 * Deliberately does NOT revalidate. Nothing server-rendered reads `blocks` —
 * the curriculum row shows a title and a description — so revalidating would
 * re-render the route and drop the router-cache entry for the pathway on every
 * keystroke pause, in exchange for no pixel changing. Add it back alongside
 * whatever first renders block content.
 */
export async function saveLectureContentAction(
  pathwayId: string,
  itemId: string,
  blocks: Block[],
) {
  await requireAdmin();
  saveWeekItemBlocks(pathwayId, itemId, blocks);
}

export async function deleteLearnersAction(pathwayId: string, ids: readonly string[]) {
  await requireAdmin();
  deleteLearners(ids);
  revalidatePathway(pathwayId);
}

/**
 * The learner export, as CSV text.
 *
 * Returns the finished format rather than rows: which columns, in which order,
 * under which labels is one decision, and splitting it across a server action
 * and a client formatter made object-key order an implicit contract across the
 * boundary. The client's remaining job is to hand the string to the browser,
 * which is the half that deletes cleanly when a real endpoint serves the file.
 */
export async function exportLearnersAction(ids: readonly string[]) {
  await requireAdmin();
  return learnerCsv(learnersForExport(ids));
}

export async function publishPathwayAction(pathwayId: string) {
  await requireAdmin();
  publishPathway(pathwayId);
  revalidatePathway(pathwayId);
  revalidatePath("/admin/pathways");
}
