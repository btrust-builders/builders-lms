"use client";

import { useOptimistic, useState, useTransition } from "react";
import { FormError } from "@/components/ui/form-actions";
import { Toggle } from "@/components/ui/toggle";
import type { ActionState } from "@/lib/types/action-state";

/**
 * The Published / Unpublished switch — the pathway header's and the cohort
 * header's. Each wraps it with the write it makes.
 *
 * Optimistic rather than plain local state. The write is a round trip, and a
 * switch that does not move until the server answers reads as broken — but
 * local state alone is what the pathway switch used to be, and it lied: it
 * moved and saved nothing. `useOptimistic` gives the immediate movement AND
 * makes the lie impossible, because the optimistic value is discarded the
 * moment the transition ends and the revalidated `published` prop takes over.
 * A rejected write snaps back on its own and says why.
 *
 * `useMenuAction` is not reused here even though it is the same three lines:
 * it owns its own `startTransition`, and the optimistic update has to run
 * INSIDE the same transition as the await or React discards it immediately.
 */
export function PublishSwitch({
  published,
  onToggle,
}: {
  published: boolean;
  onToggle: (next: boolean) => Promise<ActionState>;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [optimistic, setOptimistic] = useOptimistic(published);

  return (
    <div className="flex flex-col items-end">
      <Toggle
        checked={optimistic}
        disabled={pending}
        label={optimistic ? "Published" : "Unpublished"}
        onChange={(next) =>
          startTransition(async () => {
            setOptimistic(next);
            setError((await onToggle(next))?.error ?? null);
          })
        }
      />
      <FormError error={error} className="mt-1 text-xs" />
    </div>
  );
}
