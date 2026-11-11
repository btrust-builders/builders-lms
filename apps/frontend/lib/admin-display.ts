/**
 * Small formatting helpers shared by the admin screens. Presentation only —
 * nothing here talks to the API.
 */

import { plural } from "@/lib/analytics-display";
import { DAY_MONTH, elapsed, TIME_24H } from "@/lib/date";
import { USER_ROLE_LABELS, type UserRole } from "@/lib/validation/admin-options";
import {
  ENGAGEMENT_MODE_LABELS,
  asEngagementMode,
  type EngagementMode,
} from "@/lib/validation/pathway-options";

/** "Stephanie Titcombe" -> "Stephanie", for the dashboard greeting. */
export function firstName(name: string) {
  return name.trim().split(/\s+/)[0] || name;
}

/** A GitHub handle as the profile URL the row menu and the Student profile copy. */
export const githubUrl = (handle: string) => `https://github.com/${handle}`;

/**
 * Role label under the name in the sidebar.
 *
 * `roles` is `string[]` on `UserResponse` and the vocabulary is enforced in
 * Postgres rather than in the type, so this maps the roles that exist and falls
 * back to the raw value rather than pretending an unknown role is a member.
 */
export function adminDisplayRole(roles: readonly string[]) {
  if (roles.includes("admin" satisfies UserRole)) return "Super Admin";
  const role = primaryRole(roles);
  return role ? USER_ROLE_LABELS[role] : (roles[0] ?? "Member");
}

/**
 * Highest-ranked first. A person can hold several roles — every seeded admin
 * is also a student — and the pill names the one that says most about what
 * they do here.
 */
const ROLE_PRECEDENCE: readonly UserRole[] = ["admin", "faculty", "mentor", "moderator", "student"];

/** The highest-ranked role a person holds, or `null` for none we know. */
export const primaryRole = (roles: readonly string[]): UserRole | null =>
  ROLE_PRECEDENCE.find((r) => roles.includes(r)) ?? null;

/**
 * The one enrolment mode worth naming on a learner's pill, or `null`: a
 * learner on both modes, or on none yet, is plain "Learner" rather than a
 * guess.
 */
export const soleMode = (modes: readonly string[]): EngagementMode | null =>
  modes.length === 1 ? asEngagementMode(modes[0]) : null;

/**
 * The role pill in the user directory: "Admin", "Faculty", "Learner - Live
 * Cohort"… A role plus an enrolment MODE, composed here because neither
 * column holds the label: `users.roles` says student, `enrolments.mode` says
 * live-cohort.
 */
export function directoryRoleLabel(role: UserRole | null, mode: EngagementMode | null) {
  if (!role) return "Member";
  if (role !== "student" || !mode) return USER_ROLE_LABELS[role];
  return `${USER_ROLE_LABELS.student} - ${ENGAGEMENT_MODE_LABELS[mode]}`;
}

/** Hoisted: resolving a locale and options is the expensive half of Intl. */
const DATE_PARTS = new Intl.DateTimeFormat("en-GB", {
  weekday: "long",
  day: "numeric",
  month: "long",
  timeZone: "UTC",
});

/**
 * "Monday, 22 June." — the date line beside every admin page title.
 *
 * Rendered on the server, so it is the server's day. That is fine for a
 * greeting and avoids the hydration mismatch a client-side `new Date()` would
 * cause when the two disagree across midnight or a timezone.
 */
export function todayLabel(now: Date = new Date()) {
  // `formatToParts` rather than `format`: the design prints "Monday, 22 June."
  // and no en-GB pattern gives both the comma after the weekday and no year.
  const parts = DATE_PARTS.formatToParts(now);
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? "";
  return `${get("weekday")}, ${get("day")} ${get("month")}.`;
}

/**
 * "just now", "2 days ago", "12 Jun" — the age beside a notice.
 *
 * Rendered on the server, like `todayLabel()` above and for the same reason:
 * a client-side `new Date()` disagrees with the server across midnight or a
 * timezone and produces a hydration mismatch. The consequence is that the
 * label does not tick while a page is open, which is the right trade for a
 * list that is itself a server render.
 *
 * Past a week it falls back to a date, because "37 days ago" is a worse answer
 * than "12 Jun" — and that is the form the third fixture seed already used
 * before these were real instants.
 */
export function relativeAge(iso: string, now: Date = new Date()) {
  const age = ageOf(iso, now);
  return age.kind === "relative" ? age.phrase : age.label;
}

/**
 * `relativeAge`, with which of its two forms it took — so a sentence can say
 * "by Ada 2 days ago" but "by Ada on 12 Jun" without parsing the label back.
 */
export function ageOf(
  iso: string,
  now: Date = new Date(),
): { kind: "relative"; phrase: string } | { kind: "date"; label: string } {
  const { count, unit } = elapsed(iso, now);
  if (count === 0 && unit === "minute") return { kind: "relative", phrase: "just now" };
  if (unit === "day" && count > 7) return { kind: "date", label: DAY_MONTH.format(new Date(iso)) };
  return { kind: "relative", phrase: `${plural(count, unit)} ago` };
}

const SENT_DAY = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "long",
  timeZone: "UTC",
});

/**
 * "30 June, 17:00 UTC" — when a notice went out, for the faculty card's "Date
 * sent". An instant, so it says its zone; the comp's "17:00-18:30 GMT" is an
 * event's time range copied onto a notice, which has no end.
 */
export function sentLabel(iso: string) {
  const at = new Date(iso);
  return `${SENT_DAY.format(at)}, ${TIME_24H.format(at)} UTC`;
}
