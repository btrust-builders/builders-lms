"use client";

import { useOptimistic, useState, useTransition } from "react";
import { setPathwayStatusAction } from "@/app/actions/pathways";
import { FormError } from "@/components/ui/form-actions";
import { Toggle } from "@/components/ui/toggle";

/**
 * The Published / Unpublished switch in the pathway header.
 *
 * "Unpublished" is the design's word for `Draft`. The status column holds
 * three values and this switch reaches two of them; Archive is the button
 * beside it.
 *
 * Optimistic rather than plain local state. The write is a round trip, and a
 * switch that does not move until the server answers reads as broken — but
 * local state alone is what this component used to be, and it lied: it moved
 * and saved nothing. `useOptimistic` gives the immediate movement AND makes
 * the lie impossible, because the optimistic value is discarded the moment the
 * transition ends and the revalidated `published` prop takes over. A rejected
 * write snaps back on its own.
 *
 * `useMenuAction` is not reused here even though it is the same three lines:
 * it owns its own `startTransition`, and the optimistic update has to run
 * INSIDE the same transition as the await or React discards it immediately.
 */
export function PublishToggle({
  pathwayId,
  published,
}: {
  pathwayId: string;
  published: boolean;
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
            const status = next ? "Published" : "Draft";
            setError((await setPathwayStatusAction(pathwayId, status))?.error ?? null);
          })
        }
      />
      <FormError error={error} className="mt-1 text-xs" />
    </div>
  );
}
