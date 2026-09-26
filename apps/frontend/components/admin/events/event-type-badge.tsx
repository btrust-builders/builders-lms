import { EVENT_TYPE_TONES, type EventType } from "@/lib/validation/event-options";
import { cn } from "@/lib/utils";

/**
 * The 11px pill the events section draws — Figma "Calendar Event Badge"
 * (12381:60786) for the type, and the same shape again for the platform.
 *
 * Not `Badge`: this is 11px where `Badge` is 12px, it ellipsises at a fixed
 * width on the event row, and two of the six type fills (sky, pink) have no
 * `Badge` tone.
 *
 * `text-[11px]` rather than a `--text-*` token on purpose: tailwind-merge
 * classifies an arbitrary length into the font-size group natively, where an
 * unregistered named token would be filed as a colour and silently dropped by
 * `cn` (lesson 50). Measured both ways before choosing — which is the reason
 * the base string lives HERE and is not retyped at the two call sites that
 * want it, because a copy without this paragraph gets "fixed" to a token.
 */
export function Pill({
  tone,
  className,
  children,
}: {
  tone: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center truncate rounded px-1.5 py-0.5 text-[11px] font-medium",
        tone,
        className,
      )}
    >
      {children}
    </span>
  );
}

export function EventTypeBadge({ type, className }: { type: EventType; className?: string }) {
  return (
    <Pill tone={EVENT_TYPE_TONES[type]} className={cn("max-w-[75px]", className)}>
      {type}
    </Pill>
  );
}
