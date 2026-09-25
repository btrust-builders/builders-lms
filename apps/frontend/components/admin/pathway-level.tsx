import type { PathwayLevel } from "@/lib/validation/pathway-options";
import { cn } from "@/lib/utils";

/** Dot colour per difficulty, reading cool-to-hot as the design draws it. */
const LEVEL_DOT: Record<PathwayLevel, string> = {
  Beginner: "bg-green-500",
  Intermediate: "bg-accent-500",
  "Int./Adv.": "bg-yellow-500",
  Advanced: "bg-red-500",
  "All Levels": "bg-purple-700",
};

/**
 * The difficulty marker on the pathway cards and the detail header — a bare dot
 * plus a muted label rather than a filled pill, which is why it is not a
 * `Badge`. Shared so the colour cannot drift: the header used to hard-code the
 * Intermediate accent and so drew every level in the same colour.
 */
export function PathwayLevelTag({ level, className }: { level: PathwayLevel; className?: string }) {
  return (
    <span className={cn("flex items-center gap-1.5", className)}>
      <span className={cn("size-2.5 shrink-0 rounded-full", LEVEL_DOT[level])} />
      <span className="text-xs font-medium text-gray-400">{level}</span>
    </span>
  );
}
