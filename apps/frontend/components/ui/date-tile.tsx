import { cn } from "@/lib/utils";

/**
 * A month over a day — the date tile the faculty Notices (Figma 13728:163828)
 * and Live Sessions (13728:165091) rows lead with. `dark` is the Next Session
 * hero's slate tile on its gradient (13728:171765). The caller formats the
 * parts: events print the day as is, sessions zero-pad it.
 */
export function DateTile({
  month,
  day,
  dateTime,
  dark = false,
  className,
}: {
  month: string;
  day: string;
  /** The `yyyy-mm-dd` the tile shows, for `<time>`. */
  dateTime: string;
  dark?: boolean;
  className?: string;
}) {
  return (
    <time
      dateTime={dateTime}
      className={cn(
        "flex w-[62px] shrink-0 flex-col items-center justify-center rounded border p-2",
        dark ? "border-gray-700 bg-gray-700" : "border-gray-200 bg-gray-100",
        className,
      )}
    >
      <span className={cn("text-xs", dark ? "text-gray-200" : "text-gray-500")}>{month}</span>
      <span className={cn("text-lg font-semibold", dark ? "text-white" : "text-gray-900")}>
        {day}
      </span>
    </time>
  );
}
