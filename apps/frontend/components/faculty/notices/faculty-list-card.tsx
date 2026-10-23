import { SearchFilterRow } from "@/components/admin/search-filter-row";
import { AlertTriangle, ChevronDown, Users01, type IconProps } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import type { AudienceLabel } from "@/lib/validation/admin-options";
import { cn } from "@/lib/utils";

/**
 * The shell both cards of the faculty Notices & Events tab are drawn in —
 * Figma 13728:163190 and 13728:163668: a title, a search row, a list that
 * scrolls past the comp's height, and View all.
 *
 * Search, its actions and View all are drawn and disabled: there is no search
 * endpoint, and the API's newest 20 are all in the list already. The list
 * scrolls rather than growing the page by twenty — the admin cards' rule.
 *
 * The scroller is `relative` because its rows carry `sr-only` labels:
 * absolutely positioned, they would otherwise resolve past it and stretch the
 * page below the card (see app-frame.tsx). It lives here once so a third list
 * cannot forget it.
 *
 * `items: null` is "could not load", kept apart from "none yet".
 */
export function FacultyListCard<T>({
  title,
  searchId,
  searchLabel,
  actions,
  items,
  errorMessage,
  empty,
  listClassName,
  renderItem,
}: {
  title: string;
  searchId: string;
  searchLabel: string;
  /** Beside the search field; the row's own Filter button when omitted. */
  actions?: React.ReactNode;
  items: readonly T[] | null;
  errorMessage: string;
  empty: { icon: React.ComponentType<IconProps>; message: string };
  /** The scroller's height, the comp's for this card. */
  listClassName: string;
  renderItem: (item: T) => React.ReactNode;
}) {
  return (
    <Card className="flex flex-col gap-4 p-6">
      <CardHeader title={title} />
      <SearchFilterRow id={searchId} label={searchLabel} placeholder="Search" actions={actions} />

      {items === null ? (
        <EmptyState icon={AlertTriangle} message={errorMessage} />
      ) : items.length === 0 ? (
        <EmptyState icon={empty.icon} message={empty.message} />
      ) : (
        <ul className={cn("relative flex flex-col gap-4 overflow-y-auto", listClassName)}>
          {items.map(renderItem)}
        </ul>
      )}

      <Button variant="secondary" size="sm" disabled className="w-full">
        View all
        <ChevronDown className="size-5" />
      </Button>
    </Card>
  );
}

/**
 * Who a notice or an event is for — the comp's `users-01` people count, drawn
 * as the audience's labels: audiences are labels with no mapping to people
 * yet, so there is nothing to count.
 */
export function AudienceMeta({ audience }: { audience: readonly AudienceLabel[] }) {
  return (
    <span className="flex min-w-0 items-center gap-1">
      <Users01 className="size-3.5 text-gray-400" />
      <span className="sr-only">Audience:</span>
      <span className="truncate">{audience.join(", ")}</span>
    </span>
  );
}
