import { Badge } from "@/components/ui/badge";
import {
  ENGAGEMENT_MODE_LABELS,
  MODE_TONES,
  type EngagementMode,
} from "@/lib/validation/pathway-options";

/** A pathway's mode pills on the faculty pages — secondary for live, accent for self-paced. */
export function ModeBadges({ modes }: { modes: readonly EngagementMode[] }) {
  return (
    <div className="flex items-center gap-1">
      {modes.map((mode) => (
        <Badge key={mode} tone={MODE_TONES[mode]}>
          {ENGAGEMENT_MODE_LABELS[mode]}
        </Badge>
      ))}
    </div>
  );
}
