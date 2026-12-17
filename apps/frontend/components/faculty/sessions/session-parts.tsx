import { CalendarMini, Users01, VideoRecorder } from "@/components/icons";
import { Button, buttonClasses } from "@/components/ui/button";
import { DateTile } from "@/components/ui/date-tile";
import { plural } from "@/lib/analytics-display";
import { sessionDateTile, sessionWhenLabel } from "@/lib/live-session-display";
import type { LiveSession } from "@/lib/types/live-sessions";
import { cn } from "@/lib/utils";

/**
 * The pieces every session row shares — Figma 13728:165091 (Upcoming
 * Sessions), 13728:171765 (the Next Session hero) and 13728:166643 (the
 * details header). Server-safe: no hooks.
 */

/** A session's date tile: the shared `DateTile`, day zero-padded. */
export function SessionDateTile({ date, dark = false }: { date: string; dark?: boolean }) {
  return <DateTile {...sessionDateTile(date)} dateTime={date} dark={dark} />;
}

/**
 * "Tue • 17:00-18:30 GMT" and the audience under a session's title — "35" in
 * a row, "35 learners" (`spelled`) in the details header.
 */
export function SessionMeta({
  session,
  dark = false,
  spelled = false,
}: {
  session: LiveSession;
  dark?: boolean;
  spelled?: boolean;
}) {
  const icon = dark ? "text-white" : "text-gray-400";
  return (
    <div className={cn("flex items-center gap-4 text-xs", dark ? "text-white" : "text-gray-500")}>
      <span className="flex items-center gap-1">
        <CalendarMini className={icon} />
        {sessionWhenLabel(session)}
      </span>
      <span className="flex items-center gap-1">
        <Users01 className={cn("size-3.5", icon)} />
        {spelled ? (
          plural(session.expected, "learner")
        ) : (
          <>
            {session.expected}
            <span className="sr-only"> learners</span>
          </>
        )}
      </span>
    </div>
  );
}

/**
 * Start Session: the call itself, in a new tab. A link, not a button — the
 * session's location is where it happens; there is no "start" to record.
 * Drawn disabled when `joinUrl` offers none (`url: null`).
 */
export function StartSessionLink({
  url,
  title,
  variant = "secondary",
}: {
  url: string | null;
  title: string;
  variant?: "primary" | "secondary";
}) {
  if (!url) {
    return (
      <Button variant={variant} size="sm" className="shrink-0 gap-2" disabled>
        <VideoRecorder className="size-5" />
        Start Session
      </Button>
    );
  }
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
