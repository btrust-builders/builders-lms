import type { SessionDraft } from "@/lib/session-draft-store";
import { isWebUrl } from "@/lib/submission-display";
import { todayIn, zonedInstant } from "@/lib/date";
import {
  AGENDA_MINUTES,
  MAX_SESSION_ITEMS,
  RESOURCE_URL_MAX_LENGTH,
  SESSION_CAPACITY,
  SESSION_DESCRIPTION_MAX_LENGTH,
  SESSION_ITEM_MAX_LENGTH,
  SESSION_LOCATION_MAX_LENGTH,
  SESSION_TITLE_MAX_LENGTH,
} from "@/lib/validation/live-session-options";

/**
 * The Schedule Live Session wizard's five steps, and what "done" means for each
 * — route config, so no zod: every page that imports it is a client component
 * (lesson 40). The predicates are the step guards and the Next buttons'
 * conditions; the API and the action's schema enforce the same rules for real.
 */
export const SESSION_WIZARD_BASE = "/dashboard/sessions/new";

export const SESSION_STEPS = [
  { key: "details", label: "Details" },
  { key: "participants", label: "Participants" },
  { key: "breakouts", label: "Breakout Groups" },
  { key: "resources", label: "Resources" },
  { key: "review", label: "Review & Publish" },
] as const;

export type SessionStepKey = (typeof SESSION_STEPS)[number]["key"];

export const stepHref = (key: SessionStepKey) => `${SESSION_WIZARD_BASE}/${key}`;

const fits = (text: string, max: number) => {
  const length = text.trim().length;
  return length >= 1 && length <= max;
};

/** A whole number within `range`, from what an input gave. */
export function wholeIn(value: string, range: { min: number; max: number }): boolean {
  const n = Number(value);
  return value.trim() !== "" && Number.isInteger(n) && n >= range.min && n <= range.max;
}

/** Minutes from `HH:mm` to `HH:mm` — negative or zero when the end is not later. */
export function durationMinutes(start: string, end: string): number | null {
  const at = (t: string) => {
    const match = /^(\d{2}):(\d{2})/.exec(t);
    return match ? Number(match[1]) * 60 + Number(match[2]) : null;
  };
  const from = at(start);
  const to = at(end);
  return from === null || to === null ? null : to - from;
}

/** A resource link: http(s) (`isWebUrl`, as the session's location is judged) and not too long. */
export function isLink(url: string): boolean {
  return isWebUrl(url.trim()) && url.trim().length <= RESOURCE_URL_MAX_LENGTH;
}

/**
 * The session's learners among the cohort's: all of them, or the ones chosen —
 * what the Breakout Groups and Review steps deal and list.
 */
export function sessionAudience<T extends { enrolmentId: string }>(
  draft: Pick<SessionDraft, "openToAll" | "participants">,
  learners: readonly T[],
): T[] {
  if (draft.openToAll) return [...learners];
  const chosen = new Set(draft.participants);
  return learners.filter((l) => chosen.has(l.enrolmentId));
}

/**
 * The dates a session can take: within its cohort's, and not before today in
 * the session's own zone — the Date field's bounds and part of
 * `detailsComplete`. A changed cohort keeps the date typed, so this is
 * checked here, not only by the picker.
 */
export function sessionDateRange(d: Pick<SessionDraft, "cohortStart" | "cohortEnd" | "timezone">) {
  const today = todayIn(d.timezone || "UTC");
  return { min: d.cohortStart > today ? d.cohortStart : today, max: d.cohortEnd };
}

export function dateInRange(d: SessionDraft): boolean {
  const { min, max } = sessionDateRange(d);
  return /^\d{4}-\d{2}-\d{2}$/.test(d.date) && d.date >= min && (max === "" || d.date <= max);
}

/**
 * Whether the session ends after it starts as instants in its zone, not only
 * as clock times: across a spring-forward gap 02:30–03:15 in New York ends
 * before it begins. `null` until both times and the zone are set.
 */
export function endsAfterStart(d: SessionDraft): boolean | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.date) || d.startTime === "" || d.endTime === "" || d.timezone === "") {
    return null;
  }
  return zonedInstant(d.date, d.endTime, d.timezone) > zonedInstant(d.date, d.startTime, d.timezone);
}

export function detailsComplete(d: SessionDraft): boolean {
  const minutes = durationMinutes(d.startTime, d.endTime);
  return (
    endsAfterStart(d) === true &&
    d.cohort !== "" &&
    fits(d.title, SESSION_TITLE_MAX_LENGTH) &&
    dateInRange(d) &&
    minutes !== null &&
    minutes > 0 &&
    d.timezone !== "" &&
    d.location.trim().length <= SESSION_LOCATION_MAX_LENGTH &&
    (d.capacity.trim() === "" || wholeIn(d.capacity, SESSION_CAPACITY)) &&
    d.description.trim().length <= SESSION_DESCRIPTION_MAX_LENGTH &&
    d.agenda.length <= MAX_SESSION_ITEMS &&
    d.agenda.every((item) => fits(item.title, SESSION_ITEM_MAX_LENGTH) && wholeIn(item.minutes, AGENDA_MINUTES)) &&
    d.checklist.length <= MAX_SESSION_ITEMS &&
    d.checklist.every((item) => fits(item.label, SESSION_ITEM_MAX_LENGTH))
  );
}

export function participantsComplete(d: SessionDraft): boolean {
  return detailsComplete(d) && (d.openToAll || d.participants.length > 0);
}

export function breakoutsComplete(d: SessionDraft): boolean {
  return (
    participantsComplete(d) &&
    (!d.breakoutsOn ||
      (d.breakouts.length > 0 &&
        d.breakouts.length <= MAX_SESSION_ITEMS &&
        d.breakouts.some((b) => b.members.length > 0)))
  );
}

/** Blank link rows are dropped on publish, so only typed ones must be links. */
export function resourcesComplete(d: SessionDraft): boolean {
  const typed = d.links.filter((link) => link.url.trim() !== "");
  return (
    breakoutsComplete(d) &&
    (!d.resourcesOn || (typed.length <= MAX_SESSION_ITEMS && typed.every((link) => isLink(link.url))))
  );
}

/** What each step requires of the steps before it; Details is the entry. */
export const STEP_COMPLETE: Record<SessionStepKey, (draft: SessionDraft) => boolean> = {
  details: () => true,
  participants: detailsComplete,
  breakouts: participantsComplete,
  resources: breakoutsComplete,
  review: resourcesComplete,
};

/** Which step owns a validation failure, from the first segment of its path. */
export function stepOfPath(path: readonly PropertyKey[]): SessionStepKey {
  switch (String(path[0] ?? "")) {
    case "participants":
      return "participants";
    case "breakouts":
      return "breakouts";
    case "resources":
      return "resources";
    default:
      return "details";
  }
}
