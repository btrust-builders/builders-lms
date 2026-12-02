import { CalendarMini, Users01, VideoRecorder } from "@/components/icons";
import { buttonClasses } from "@/components/ui/button";
import { sessionDateTile, sessionWhenLabel } from "@/lib/live-session-display";
import type { LiveSession } from "@/lib/types/live-sessions";
import { cn } from "@/lib/utils";

/**
 * The pieces every session row shares — Figma 13728:165091 (Upcoming
 * Sessions) and 13728:171765 (the Next Session hero). Server-safe: no hooks.
 */

/** "JUN" over "24". `dark` is the hero's slate tile on the gradient. */
export function SessionDateTile({ date, dark = false }: { date: string; dark?: boolean }) {
  const tile = sessionDateTile(date);
  return (
    <time
      dateTime={date}
      className={cn(
        "flex w-[62px] shrink-0 flex-col items-center justify-center rounded border p-2",
        dark ? "border-gray-700 bg-gray-700" : "border-gray-200 bg-gray-100",
      )}
    >
      <span className={cn("text-xs", dark ? "text-gray-200" : "text-gray-500")}>{tile.month}</span>
      <span className={cn("text-lg font-semibold", dark ? "text-white" : "text-gray-900")}>
        {tile.day}
      </span>
    </time>
  );
}

/** "Tue • 17:00-18:30 GMT" and the audience count, under a session's title. */
export function SessionMeta({ session, dark = false }: { session: LiveSession; dark?: boolean }) {
  const icon = dark ? "text-white" : "text-gray-400";
  return (
    <div className={cn("flex items-center gap-4 text-xs", dark ? "text-white" : "text-gray-500")}>
      <span className="flex items-center gap-1">
        <CalendarMini className={icon} />
        {sessionWhenLabel(session)}
      </span>
      <span className="flex items-center gap-1">
        <Users01 className={cn("size-3.5", icon)} />
        {session.expected}
        <span className="sr-only"> learners</span>
      </span>
    </div>
  );
}

/**
 * Start Session: the call itself, in a new tab. A link, not a button — the
 * session's location is where it happens; there is no "start" to record.
 */
export function StartSessionLink({
  url,
  title,
  variant = "secondary",
}: {
  url: string;
  title: string;
  variant?: "primary" | "secondary";
}) {
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      aria-label={`Start ${title} (opens the call in a new tab)`}
      className={buttonClasses({ variant, size: "sm", className: "shrink-0 gap-2" })}
    >
      <VideoRecorder className="size-5" />
      Start Session
    </a>
  );
}
