"use server";

import { revalidatePath } from "next/cache";
import { ApiError, ApiFailure, serverFetch } from "@/lib/api-client";
import { mutate, revalidateEnrolments, seg } from "@/lib/api/mutate";
import logger, { toError } from "@/lib/logger";
import type { CurriculumWeekResponse } from "@builders-lms/api-types";
import { learnersForExport } from "@/lib/api/learners";
import type { ActionState } from "@/lib/types/action-state";
import { getAuthCookie } from "@/lib/auth";
import type { PathwayResponse } from "@builders-lms/api-types";
import { learnerCsv } from "@/lib/csv";
import { requireAdmin } from "@/lib/session";
import type { Block } from "@/lib/types/pathways";
import {
  MODES_FOR_CHOICE,
  asEngagementMode,
  type EngagementChoice,
  type ExternalLinkKind,
  type PathwayStatus,
} from "@/lib/validation/pathway-options";
import { createPathwaySchema } from "@/lib/validation/pathways";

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
 * in full, and no id it carries reaches the database: the backend mints every
 * week and lecture id, because ids a client minted are not ours to trust.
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
        objectives: values.objectives,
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

  // The weeks and lectures the wizard collected go to the API, one request
  // per week and one per lecture. There is no bulk endpoint and a pathway has
  // a handful of weeks, so a loop is the right shape — but it is sequential
  // on purpose: a week has to exist before its lectures can reference it.
  //
  // This used to hand the curriculum to the fixture. When the detail page
  // moved to the API the fixture stopped being read, and for a while the
  // weeks were simply dropped — three wizard steps of typing that vanished
  // on submit with nothing said. Persisting them is the point of the
  // endpoints existing.
  //
  // A failure here leaves the pathway created but under-populated rather than
  // failing the whole submit: the row is already committed and the admin
  // should land on the success screen for a pathway that exists. The weeks
  // they lose are recoverable by hand; a 500 after a successful create is
  // not.
  for (const week of values.weeks) {
    try {
      const created_week = await serverFetch<CurriculumWeekResponse>(
        `/pathways/${seg(created.slug)}/weeks`,
        {
          method: "POST",
          token: await getAuthCookie(),
          body: JSON.stringify({
            title: week.title,
            description: week.description,
            scheduled: week.scheduled,
            publishBy: week.publishBy,
            publishDate: week.date || null,
            publishTime: week.time || null,
            timezone: week.timezone,
            timezoneLabel: week.timezoneLabel,
            daysAfterEnrolment: week.daysAfterEnrolment
              ? Number(week.daysAfterEnrolment)
              : null,
          }),
        },
      );

      for (const item of week.items) {
        await serverFetch<unknown>(
          `/pathways/${seg(created.slug)}/weeks/${seg(created_week.id)}/lectures`,
          {
            method: "POST",
            token: await getAuthCookie(),
            body: JSON.stringify({ title: item.title, description: item.description }),
          },
        );
      }
    } catch (err) {
      // Logged even for an API failure: serverFetch's line says a call failed,
      // this one says what it cost — the pathway exists, the admin saw success,
      // and this week was dropped. The request id ties the two together.
      logger.error(
        {
          err: toError(err),
          request_id: err instanceof ApiFailure ? err.requestId : undefined,
          slug: created.slug,
          week: week.title,
        },
        "pathway created but a curriculum week could not be saved",
      );
    }
  }

  revalidatePath("/admin/pathways");
  return { ok: true, slug: created.slug };
}

const COVER_ERRORS = {
  400: "That file isn't a PNG, JPG, WebP or GIF image.",
  404: "That pathway no longer exists.",
  413: "That image is over 2 MB.",
} as const;

/**
 * Upload a pathway's cover — sent by the Review step once `createPathway` has
 * returned a slug, so a failed upload never undoes a created pathway.
 *
 * FormData rather than a typed payload: a `File` crosses the action boundary
 * only that way. The backend takes the raw bytes, not multipart, and is the
 * only gate: it identifies the type from the bytes and caps the size, and its
 * 400/413 come back as messages. This action checks nothing beyond the entry
 * being a file; the picker turns away what it can before Create.
 */
export async function uploadPathwayCover(slug: string, formData: FormData): Promise<ActionState> {
  const file = formData.get("file");
  if (!(file instanceof File)) return { error: COVER_ERRORS[400] };
  // The backend is the gate — it sniffs the bytes and caps the size, and its
  // 400/413 come back as the messages below. The picker has already turned
  // away what it can; checking again here would be a third copy of the rules.
  return mutate(
    `/pathways/${seg(slug)}/cover`,
    { method: "PUT", headers: { "Content-Type": "application/octet-stream" }, body: file },
    COVER_ERRORS,
    () => {
      // The grid and the detail header both render `cover_url`, just changed.
      revalidatePath("/admin/pathways");
      pathwayPage(slug)();
    },
  );
}

/* ------------------------------------------------------------------------- *
 * Row actions
 *
 * The dropdown menus on the pathway detail screens. Each is the same beats:
 * guard, call the endpoint, revalidate on success. They take positional
 * arguments rather than FormData because they are called from a menu item,
 * not submitted from a form.
 *
 * Every one re-guards with `requireAdmin()`: a server action is its own entry
 * point, reachable by POST without ever rendering the page that hosts the
 * menu. The endpoint re-checks too, with `AdminUser`, and that one is the real
 * gate. This one costs an extra hop rather than saving one, and it is kept
 * because it also redirects to /login on a stale cookie, which a bare 401
 * from the endpoint cannot do — the user would see "Something went wrong"
 * instead of being signed in again.
 *
 * They return `ActionState` rather than `void`. While these wrote to a fixture
 * they could not fail, so firing one and letting the revalidate redraw was
 * honest. Over the network a 500 means the menu closes, the row stays, and
 * nothing anywhere says why — so the caller gets something to render.
 *
 * Revalidate only AFTER a success: evicting the router cache for a call that
 * failed costs a re-render and changes nothing.
 * ------------------------------------------------------------------------- */

/** Revalidate one pathway's detail page — the default after a pathway write. */
const pathwayPage = (pathwayId: string) => () => revalidatePath(`/admin/pathways/${pathwayId}`);

export async function deleteWeekAction(pathwayId: string, weekId: string) {
  await requireAdmin();
  return mutate(
    `/pathways/${seg(pathwayId)}/weeks/${seg(weekId)}`,
    { method: "DELETE" },
    "That week has already been deleted.",
    pathwayPage(pathwayId),
  );
}

export async function duplicateWeekAction(pathwayId: string, weekId: string) {
  await requireAdmin();
  return mutate(
    `/pathways/${seg(pathwayId)}/weeks/${seg(weekId)}/duplicate`,
    { method: "POST" },
    "That week no longer exists.",
    pathwayPage(pathwayId),
  );
}

export async function addWeekItemAction(pathwayId: string, weekId: string, title: string) {
  await requireAdmin();
  return mutate(
    `/pathways/${seg(pathwayId)}/weeks/${seg(weekId)}/lectures`,
    { method: "POST", body: JSON.stringify({ title }) },
    "That week no longer exists.",
    pathwayPage(pathwayId),
  );
}

export async function deleteWeekItemAction(pathwayId: string, itemId: string) {
  await requireAdmin();
  return mutate(
    `/pathways/${seg(pathwayId)}/lectures/${seg(itemId)}`,
    { method: "DELETE" },
    "That lecture has already been deleted.",
    pathwayPage(pathwayId),
  );
}

export async function duplicateWeekItemAction(pathwayId: string, itemId: string) {
  await requireAdmin();
  return mutate(
    `/pathways/${seg(pathwayId)}/lectures/${seg(itemId)}/duplicate`,
    { method: "POST" },
    "That lecture no longer exists.",
    pathwayPage(pathwayId),
  );
}

/**
 * Add an external link to this pathway, in this mode.
 *
 * `pathwayId` used to be passed only to `revalidatePath` while the mutator
 * wrote to a global per-mode object — so adding a link from any pathway other
 * than Mastering Bitcoin succeeded, revalidated, and showed nothing. It is
 * part of the URL now.
 *
 * `mode` is narrowed here rather than interpolated raw: it comes from a client
 * component's props and ends up in a query string.
 */
export async function addExternalLinkAction(
  pathwayId: string,
  mode: string,
  kind: ExternalLinkKind,
): Promise<ActionState> {
  await requireAdmin();
  return mutate(
    `/pathways/${seg(pathwayId)}/external-links?mode=${seg(asEngagementMode(mode))}`,
    { method: "POST", body: JSON.stringify({ kind }) },
    "That pathway no longer exists.",
    pathwayPage(pathwayId),
  );
}

export async function suspendLearnerAction(pathwayId: string, enrolmentId: string) {
  await requireAdmin();
  return mutate(
    `/pathways/${seg(pathwayId)}/enrolments/${seg(enrolmentId)}`,
    { method: "PATCH", body: JSON.stringify({ status: "suspended" }) },
    "That learner is no longer enrolled.",
    revalidateEnrolments,
  );
}

/**
 * Remove a learner FROM THIS PATHWAY.
 *
 * Deletes the enrolment, never the account. The menu said "Delete user", which
 * against a real `users` table would have meant something very different; it
 * now reads "Remove from pathway".
 */
export async function deleteLearnerAction(pathwayId: string, enrolmentId: string) {
  await requireAdmin();
  return mutate(
    `/pathways/${seg(pathwayId)}/enrolments/${seg(enrolmentId)}`,
    { method: "DELETE" },
    "That learner is no longer enrolled.",
    revalidateEnrolments,
  );
}

export async function deleteLearnersAction(pathwayId: string, ids: readonly string[]) {
  await requireAdmin();
  if (ids.length === 0) return null;
  return mutate(
    `/pathways/${seg(pathwayId)}/enrolments/bulk-delete`,
    { method: "POST", body: JSON.stringify({ ids }) },
    "Those learners are no longer enrolled.",
    revalidateEnrolments,
  );
}

/**
 * Autosaved by the Content Editor, as the whole block list.
 *
 * Whole-document because the editor holds it in React state: a partial update
 * would need the client and the server to agree on ordering, which one write
 * avoids. The server regenerates block ids — ids a client minted are not ours
 * to trust — so the editor's in-memory ids differ from the stored ones until
 * the next load. That was already true of the fixture.
 *
 * Deliberately does NOT revalidate, and the reasoning survives the move to a
 * real endpoint: nothing server-rendered reads `blocks` — the curriculum row
 * shows a title and a description — so revalidating would drop the router
 * cache entry for the pathway on every keystroke pause in exchange for no
 * pixel changing. Add it back alongside whatever first renders block content.
 */
export async function saveLectureContentAction(
  pathwayId: string,
  itemId: string,
  blocks: Block[],
) {
  await requireAdmin();
  return mutate(
    `/pathways/${seg(pathwayId)}/lectures/${seg(itemId)}/blocks`,
    { method: "PUT", body: JSON.stringify({ blocks }) },
    "This lecture no longer exists, so your changes cannot be saved.",
  );
}

/**
 * The learner export, as CSV text.
 *
 * Returns the finished format rather than rows: which columns, in which order,
 * under which labels is one decision, and splitting it across a server action
 * and a client formatter made object-key order an implicit contract across the
 * boundary.
 *
 * Refetches rather than reusing the page's rows — the action runs in its own
 * request, where React's `cache` is empty, and shipping rows to the client and
 * back would make the browser the source of truth for an export.
 */
export async function exportLearnersAction(
  pathwayId: string,
  ids: readonly string[],
): Promise<{ ok: true; csv: string } | { ok: false; error: string }> {
  await requireAdmin();
  try {
    const rows = await learnersForExport(`/pathways/${seg(pathwayId)}/learners`, ids);
    return { ok: true, csv: learnerCsv(rows) };
  } catch (err) {
    // API failures were logged by serverFetch; this catches a fault in
    // building the CSV, which nothing else would see.
    if (!(err instanceof ApiFailure)) logger.error({ err: toError(err), pathwayId }, "could not export pathway learners");
    return { ok: false, error: "Could not export those learners. Try again." };
  }
}

/**
 * Publish, unpublish or archive — the catalogue's one writer.
 *
 * Both publish controls land here: the header toggle sends "Published" or
 * "Draft", the kebab's "Instant publish" sends "Published". `Draft` is what
 * the toggle's "Unpublished" label means — the design uses a different word
 * for the same status, and inventing a fourth one to match the label would
 * put a value in the column that `pathways_status_valid` rejects.
 *
 * `status` is typed to the union rather than taken as a string, so a caller
 * cannot send a spelling the backend will 400 on.
 */
export async function setPathwayStatusAction(
  pathwayId: string,
  status: PathwayStatus,
): Promise<ActionState> {
  await requireAdmin();
  return mutate(
    `/pathways/${seg(pathwayId)}`,
    { method: "PATCH", body: JSON.stringify({ status }) },
    "That pathway no longer exists.",
    () => {
      pathwayPage(pathwayId)();
      // The grid's status badge reads the same column — the only pathway
      // write that shows on a second screen.
      revalidatePath("/admin/pathways");
    },
  );
}
