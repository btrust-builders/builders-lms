"use server";

import { revalidatePath } from "next/cache";
import { addPathway } from "@/lib/mock/pathways";
import { requireAdmin } from "@/lib/session";
import type { WeekItem } from "@/lib/types/pathways";
import { MODES_FOR_CHOICE, type EngagementChoice } from "@/lib/validation/pathway-options";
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
  | { ok: true; slug: string }
  | { ok: false; error: string; path: readonly PropertyKey[] }
  | null;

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
  const pathway = addPathway({
    title: values.title,
    description: values.description,
    level: values.level,
    durationWeeks: values.durationWeeks,
    modes: [...MODES_FOR_CHOICE[values.engagement as EngagementChoice]],
    objectives: values.objectives,
    weeks: values.weeks.map((week) => ({
      title: week.title,
      description: week.description,
      timing: timingLabel(week),
      items: week.items.map((item): WeekItem => ({
        id: crypto.randomUUID(),
        title: item.title,
        description: item.description,
      })),
    })),
  });

  revalidatePath("/admin/pathways");
  return { ok: true, slug: pathway.slug };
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
