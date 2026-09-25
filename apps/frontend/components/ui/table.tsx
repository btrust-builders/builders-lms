import { cn } from "@/lib/utils";

/**
 * Data table chrome — Figma "Table header cell" and "Table cell" (the columns
 * of 12489:72144).
 *
 * Figma builds the table column-by-column because that is how its auto-layout
 * works; here it is a real `<table>`, which is what the content is and what a
 * screen reader needs. The measurements are the design's: a 44px header row
 * filled Neutral Gray/50 between two hairlines, 72px body rows separated by
 * one, and 24px of horizontal padding in every cell.
 */
export function Table({ className, ...props }: React.ComponentProps<"table">) {
  return (
    <div className="w-full overflow-x-auto">
      <table className={cn("w-full table-fixed border-collapse", className)} {...props} />
    </div>
  );
}

export function TableHead({ className, ...props }: React.ComponentProps<"thead">) {
  return <thead className={cn("bg-gray-50", className)} {...props} />;
}

export function TableHeaderCell({ className, ...props }: React.ComponentProps<"th">) {
  return (
    <th
      scope="col"
      className={cn(
        "h-11 border-y border-gray-200 px-6 text-left",
        "text-xs font-medium text-gray-600",
        className,
      )}
      {...props}
    />
  );
}

export function TableRow({ className, ...props }: React.ComponentProps<"tr">) {
  return <tr className={cn("border-b border-gray-200", className)} {...props} />;
}

export function TableCell({ className, ...props }: React.ComponentProps<"td">) {
  // No vertical padding: a 40px avatar plus `py-4` makes the content box 72px
  // and the row 73 once the hairline is added — the same off-by-one the
  // Button's explicit height exists to avoid. Under border-box `h-18` is 72
  // including the border, which is what Figma draws.
  return <td className={cn("h-18 px-6 align-middle", className)} {...props} />;
}
