import { ChevronDown, SearchLg } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export interface SearchFilterRowProps {
  /** Unique per document — the pathway detail page has one of these per tab. */
  id: string;
  /** The field's accessible name: "Search users", "Search learners". */
  label: string;
  className?: string;
}

/**
 * The search field and Filter button above every admin list — the users
 * directory, the Pathways index and the pathway Learners tab all draw it
 * identically (Figma 12489:72128, 12489:72302, 12489:90228).
 *
 * Both controls are disabled: there is no search endpoint and no filter
 * vocabulary behind them. That follows the rule set in admin-topbar.tsx — a
 * control the design draws but nothing implements is rendered as drawn and
 * marked `disabled`, so it never becomes a focusable dead end.
 */
export function SearchFilterRow({ id, label, className }: SearchFilterRowProps) {
  return (
    <div className={cn("flex items-center gap-2", className)}>
      <Input
        type="search"
        id={id}
        name="q"
        disabled
        aria-label={label}
        placeholder="Search users, country, pathways, ..."
        leadingIcon={<SearchLg className="text-gray-400" />}
        containerClassName="min-w-0 flex-1"
        controlClassName="h-10 shadow-none"
        className="text-sm placeholder:text-gray-400"
      />
      <Button variant="secondary" size="sm" disabled>
        Filter
        <ChevronDown className="size-5" />
      </Button>
    </div>
  );
}
