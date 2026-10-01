import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Error banner, shared by the auth and wizard shells and by the row menus.
 *
 * `className` so a menu can place and size it without a second component —
 * there were three renderings of this same `role="alert"` paragraph before
 * it took one.
 */
export function FormError({ error, className }: { error?: string | null; className?: string }) {
  if (!error) return null;
  return (
    <p role="alert" className={cn("text-sm text-red-600", className)}>
      {error}
    </p>
  );
}

/**
 * The bottom action row: an optional leading control and the 211px primary
 * button. With a leading control the row is justified to the column edges;
 * without one the lone button sits at the left, as on Login and admin
 * activation.
 */
export function FormActions({
  leading,
  submitLabel,
  pending = false,
}: {
  leading?: React.ReactNode;
  submitLabel: string;
  pending?: boolean;
}) {
  return (
    <div className={cn("flex items-center", leading ? "justify-between" : "justify-start")}>
      {leading}
      <Button type="submit" loading={pending} className="min-w-[211px]">
        {pending ? "Please wait…" : submitLabel}
      </Button>
    </div>
  );
}
