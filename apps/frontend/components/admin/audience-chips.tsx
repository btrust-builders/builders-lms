import { Badge } from "@/components/ui/badge";
import { AUDIENCE_TONES, type AudienceLabel } from "@/lib/validation/admin-options";
import { cn } from "@/lib/utils";

/**
 * A read-only audience chip row.
 *
 * Extracted at the third instance, which is the threshold the repo's rule
 * names: the event row, the event view modal and the notice block all rendered
 * the same `map` over `AUDIENCE_TONES`, and had already drifted on list
 * semantics — two announced the chips as plain text, one as a list. One
 * element now, so a seventh audience label or a change to how "All users"
 * renders is a single edit.
 *
 * `AudiencePicker`'s own chip row is deliberately NOT this: its chips carry a
 * remove button, which makes them controls rather than output.
 */
export function AudienceChips({
  audience,
  className,
}: {
  audience: readonly AudienceLabel[];
  className?: string;
}) {
  return (
    <ul className={cn("flex flex-wrap items-center gap-2", className)}>
      {audience.map((label) => (
        <li key={label}>
          <Badge tone={AUDIENCE_TONES[label]}>{label}</Badge>
        </li>
      ))}
    </ul>
  );
}
