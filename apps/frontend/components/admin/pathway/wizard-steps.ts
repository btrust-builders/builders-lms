import type { PathwayDraft } from "@/lib/pathway-draft-store";
import {
  MAX_DURATION_WEEKS,
  MIN_DURATION_WEEKS,
  WIZARD_SEGMENT,
} from "@/lib/validation/pathway-options";

/**
 * The Create Pathway wizard's four steps, and what "done" means for each.
 *
 * Route config rather than validation, so it lives here and not in
 * lib/validation — and it carries no zod, because the step pages that import it
 * are all client components (lesson 40).
 *
 * The predicates are the step guards. They are hand-written rather than derived
 * from the zod schema on purpose: pulling `createPathwaySchema.pick(...)` into
 * four client routes is exactly the 63 kB mistake the schema split exists to
 * prevent, and the conditions are three lines each.
 */
export const WIZARD_BASE = `/admin/pathways/${WIZARD_SEGMENT}`;

export const WIZARD_STEPS = [
  { key: "details", label: "Details" },
  { key: "curriculum", label: "Curriculum" },
  { key: "lectures", label: "Lectures" },
  { key: "review", label: "Review & Publish" },
] as const;

export type WizardStepKey = (typeof WIZARD_STEPS)[number]["key"];

export const stepHref = (key: WizardStepKey) => `${WIZARD_BASE}/${key}`;

/**
 * The duration clause of `detailsComplete`, on its own.
 *
 * Split out so the field can explain itself rather than leaving the Next
 * button to grey out and say nothing: `max={52}` on a number input does not
 * stop anyone typing 66 — browsers enforce `max` only on form validation, and
 * this wizard step never submits. Derived from here rather than restated at
 * the field so the message and the gate cannot disagree about the bounds.
 */
export function durationWeeksValid(value: string): boolean {
  const duration = Number(value);
  return (
    value.trim() !== "" &&
    Number.isInteger(duration) &&
    duration >= MIN_DURATION_WEEKS &&
    duration <= MAX_DURATION_WEEKS
  );
}

/**
 * A field-name list cannot express these. `Boolean([])` is `true`, so an
 * "is `weeks` set?" guard passes with zero weeks, and `Boolean(0)` is `false`,
 * so a duration of 0 reads the same as a blank one. Predicates it is.
 */
export function detailsComplete(draft: PathwayDraft): boolean {
  return (
    draft.title.trim() !== "" &&
    draft.level !== "" &&
    draft.engagement !== "" &&
    durationWeeksValid(draft.durationWeeks) &&
    draft.objectives.some((o) => o.text.trim() !== "")
  );
}

/**
 * Composes with the step before it. Without that, a deep link to Review with a
 * draft that has weeks but no title renders a summary of blank rows.
 */
export function curriculumComplete(draft: PathwayDraft): boolean {
  return (
    detailsComplete(draft) &&
    draft.weeks.length > 0 &&
    draft.weeks.every((week) => week.title.trim() !== "")
  );
}

/**
 * What each step requires of the steps before it. Details requires nothing —
 * it is the entry point — but it still goes through the guard, so the
 * wizard-finished redirect cannot be forgotten by one page.
 *
 * Lectures is skippable by design, so it adds no condition of its own.
 */
export const STEP_COMPLETE: Record<WizardStepKey, (draft: PathwayDraft) => boolean> = {
  details: () => true,
  curriculum: detailsComplete,
  lectures: curriculumComplete,
  review: curriculumComplete,
};

/**
 * Which step owns a validation failure, from the first segments of its zod
 * path. Lives here, beside `STEP_COMPLETE`, so the step vocabulary is mapped
 * into from exactly one module — the server action returns the raw path and
 * knows nothing about wizard routes.
 */
export function stepOfPath(path: readonly PropertyKey[]): WizardStepKey {
  if (String(path[0] ?? "") !== "weeks") return "details";
  return path.includes("items") ? "lectures" : "curriculum";
}
