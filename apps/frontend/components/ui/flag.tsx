import { flagEmoji } from "@/lib/data/countries";
import { Globe } from "@/components/icons";
import { cn } from "@/lib/utils";

/**
 * Country flag shown in the Country select and on the Confirm Details card.
 *
 * Emoji rather than an SVG sprite — see `flagEmoji` for the reasoning and the
 * Windows caveat. Falls back to a globe when no country is selected yet.
 */
export function Flag({ code, className }: { code?: string; className?: string }) {
  const emoji = code ? flagEmoji(code) : "";
  if (!emoji) return <Globe className={cn("size-5 text-gray-400", className)} />;
  return (
    <span aria-hidden="true" className={cn("text-xl leading-none", className)}>
      {emoji}
    </span>
  );
}
