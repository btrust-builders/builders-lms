/**
 * Small formatting helpers shared by the admin screens. Presentation only —
 * nothing here talks to the API.
 */

/** "Stephanie Titcombe" -> "Stephanie", for the dashboard greeting. */
export function firstName(name: string) {
  return name.trim().split(/\s+/)[0] || name;
}

/**
 * Role label under the name in the sidebar.
 *
 * `roles` is `string[]` on `UserResponse` and the vocabulary is enforced in
 * Postgres rather than in the type, so this maps the roles that exist and falls
 * back to the raw value rather than pretending an unknown role is a member.
 */
export function adminDisplayRole(roles: readonly string[]) {
  if (roles.includes("admin")) return "Super Admin";
  if (roles.includes("instructor")) return "Faculty";
  if (roles.includes("student")) return "Learner";
  return roles[0] ?? "Member";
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
  const then = new Date(iso);
  const seconds = Math.floor((now.getTime() - then.getTime()) / 1000);
  if (!Number.isFinite(seconds) || seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? "" : "s"} ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.floor(hours / 24);
  if (days <= 7) return `${days} day${days === 1 ? "" : "s"} ago`;
  return SHORT_DATE.format(then);
}

const SHORT_DATE = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
});
