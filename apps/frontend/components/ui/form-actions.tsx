import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Form-level error banner, shared by the auth and wizard shells. */
export function FormError({ error }: { error?: string | null }) {
  if (!error) return null;
  return (
    <p role="alert" className="text-sm text-red-600">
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
