import Link from "next/link";
import { ArrowLeft, ArrowRight } from "@/components/icons";
import { buttonClasses } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Table pagination — Figma "Pagination" (12489:72272), the 68px footer of the
 * User Directory card.
 *
 * Page numbers are links rather than buttons so the list stays shareable and
 * survives a reload; the page lives in `?page=`. The current page is marked
 * with `aria-current` and the ellipsis is hidden from the reading order.
 */
export interface PaginationProps {
  page: number;
  totalPages: number;
  /** Builds the href for a page — lets the caller keep other query params. */
  hrefFor: (page: number) => string;
}

/**
 * The design draws exactly one shape — `1 2 3 … 8 9 10` — so this is that
 * shape, not a window that tracks the current page. Tracking it would put the
 * current page between two ellipses (`1 2 3 … 5 … 8 9 10`), which no frame
 * shows.
 */
function pageItems(total: number): (number | null)[] {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  return [1, 2, 3, null, total - 2, total - 1, total];
}

export function Pagination({ page, totalPages, hrefFor }: PaginationProps) {
  const items = pageItems(totalPages);
  const step = buttonClasses({ variant: "secondary", size: "sm" });

  return (
    <nav
      aria-label="Pagination"
      className="flex items-center justify-between border-t border-gray-200 px-6 py-4"
    >
      {page > 1 ? (
        <Link href={hrefFor(page - 1)} className={step}>
          <ArrowLeft className="size-5" />
          Previous
        </Link>
      ) : (
        <span className={cn(step, "pointer-events-none opacity-50")} aria-disabled="true">
          <ArrowLeft className="size-5" />
          Previous
        </span>
      )}

      <ol className="flex items-center gap-0.5">
        {items.map((item, i) =>
          item === null ? (
            <li
              key={`gap-${i}`}
              aria-hidden="true"
              className="flex size-10 items-center justify-center text-sm text-gray-500"
            >
              …
            </li>
          ) : (
            <li key={item}>
              <Link
                href={hrefFor(item)}
                aria-current={item === page ? "page" : undefined}
                className={cn(
                  "flex size-10 items-center justify-center rounded-lg text-sm font-medium",
                  item === page
                    ? "bg-secondary-25 text-secondary-500"
                    : "text-gray-500 hover:bg-gray-50",
                )}
              >
                {item}
              </Link>
            </li>
          ),
        )}
      </ol>

      {page < totalPages ? (
        <Link href={hrefFor(page + 1)} className={step}>
          Next
          <ArrowRight className="size-5" />
        </Link>
      ) : (
        <span className={cn(step, "pointer-events-none opacity-50")} aria-disabled="true">
          Next
          <ArrowRight className="size-5" />
        </span>
      )}
    </nav>
  );
}
