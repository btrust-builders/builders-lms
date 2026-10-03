import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

/**
 * Skeleton loading for the admin screens — the `loading.tsx` beside each admin
 * page composes these into the page's own shape, so the sections it is waiting
 * on hold their place and nothing jumps when the data lands.
 *
 * There is no Figma for loading states (figma-mcp.md lists the gap), so the
 * shapes follow the built pages: same cards, same grids, gray-100 blocks where
 * the text and figures will be.
 */

/**
 * One placeholder block. The shimmer is an `::after` band crossing it via the
 * `shimmer` keyframe; `overflow-hidden` clips the band to the block.
 *
 * `motion-safe:` so readers who prefer reduced motion get the static block.
 * No `-translate-x-full` for the band's start: Tailwind v4 puts that on the
 * separate `translate` property, which would add to the keyframe's
 * `transform` rather than be replaced by it.
 */
export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "relative overflow-hidden rounded-md bg-gray-100",
        "motion-safe:after:absolute motion-safe:after:inset-0 motion-safe:after:animate-shimmer",
        "motion-safe:after:bg-linear-to-r motion-safe:after:from-transparent motion-safe:after:via-white/70 motion-safe:after:to-transparent",
        className,
      )}
    />
  );
}

/**
 * The root of every loading screen and its only accessible part: one status
 * announced once, while each block is `aria-hidden`. `gap-8` is AdminShell's
 * section rhythm.
 */
export function SkeletonPage({ children }: { children: React.ReactNode }) {
  return (
    <div role="status" aria-busy="true" className="flex flex-col gap-8">
      <span className="sr-only">Loading…</span>
      {children}
    </div>
  );
}

/** A row of stat or figure tiles, each a label over a figure — StatCard's frame. */
export function SkeletonTiles({
  count,
  className,
  tileClassName,
}: {
  count: number;
  /** The grid's columns, e.g. `grid-cols-4`. */
  className?: string;
  tileClassName?: string;
}) {
  return (
    <div className={cn("grid gap-4", className)}>
      {Array.from({ length: count }, (_, i) => (
        <Card key={i} className={cn("flex flex-col gap-4 border-gray-100 p-4", tileClassName)}>
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-8 w-20" />
          <Skeleton className="h-3 w-36" />
        </Card>
      ))}
    </div>
  );
}

/** A titled section card: title bar, the header's rule, then the caller's blocks. */
export function SkeletonCard({
  children,
  className,
}: {
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <Card className={cn("flex flex-col gap-4 p-6", className)}>
      <Skeleton className="h-6 w-48" />
      <hr className="border-gray-200" />
      {children}
    </Card>
  );
}

/** A card header with buttons on the right, then a search bar — the list cards' top. */
function SkeletonListHeader() {
  return (
    <div className="flex flex-col gap-5 px-6 pt-5">
      <div className="flex items-start justify-between gap-4">
        <div className="flex flex-col gap-2">
          <Skeleton className="h-6 w-44" />
          <Skeleton className="h-4 w-72" />
        </div>
        <div className="flex gap-3">
          <Skeleton className="h-10 w-28" />
          <Skeleton className="h-10 w-32" />
        </div>
      </div>
      <Skeleton className="h-11 w-full max-w-[400px]" />
    </div>
  );
}

/** A table in its card: header, search, the gray column strip, then rows. */
export function SkeletonTableCard() {
  return (
    <Card className="overflow-hidden">
      <SkeletonListHeader />
      <div className="mt-5 h-11 border-y border-gray-200 bg-gray-50" />
      {Array.from({ length: 6 }, (_, i) => (
        <div
          key={i}
          className="flex h-18 items-center gap-6 border-b border-gray-200 px-6 last:border-b-0"
        >
          <div className="flex w-64 items-center gap-3">
            <Skeleton className="size-10 shrink-0 rounded-full" />
            <div className="flex flex-1 flex-col gap-2">
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-3 w-40" />
            </div>
          </div>
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-4 w-20" />
          <Skeleton className="ml-auto h-6 w-16 rounded-full" />
        </div>
      ))}
    </Card>
  );
}

/** A grid of item cards in a list card — the pathways, cohorts and groups indexes. */
export function SkeletonGridCard({ itemClassName }: { itemClassName?: string }) {
  return (
    <Card>
      <SkeletonListHeader />
      <div className="grid grid-cols-2 gap-4 p-6">
        {Array.from({ length: 4 }, (_, i) => (
          <div
            key={i}
            className={cn("flex flex-col gap-3 rounded-lg border border-gray-200 p-4", itemClassName)}
          >
            <Skeleton className="h-5 w-2/3" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-4/5" />
            <div className="mt-auto flex gap-2">
              <Skeleton className="h-6 w-20 rounded-full" />
              <Skeleton className="h-6 w-24 rounded-full" />
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}

/** A detail page's header: title and supporting line, actions on the right. */
export function SkeletonDetailHeader() {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="flex flex-col gap-3">
        <Skeleton className="h-8 w-72" />
        <Skeleton className="h-4 w-96" />
      </div>
      <div className="flex gap-3">
        <Skeleton className="h-10 w-24" />
        <Skeleton className="h-10 w-24" />
        <Skeleton className="h-10 w-32" />
      </div>
    </div>
  );
}
