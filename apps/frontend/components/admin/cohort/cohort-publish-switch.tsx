"use client";

import { useOptimistic, useTransition } from "react";
import { setCohortPublishedAction } from "@/app/actions/cohorts";
import { Toggle } from "@/components/ui/toggle";

/**
 * The Published switch in the cohort detail header — Figma 12489:90473.
 *
 * Unlike `pathway/publish-toggle.tsx`, which is local state with a docblock
 * saying there is no endpoint, this one writes: cohorts have a mutable fixture
 * and the action is complete and non-destructive, so there is no reason to draw
 * a switch that lies. The optimistic value is what keeps the flip instant while
 * the revalidate lands.
 *
 * It does mean the two switches behave differently, and that this one loses its
 * value on an HMR reload like every other fixture write.
 */
export function CohortPublishSwitch({
  cohortId,
  published,
}: {
  cohortId: string;
  published: boolean;
}) {
  const [optimistic, setOptimistic] = useOptimistic(published);
  const [, start] = useTransition();

  return (
    <Toggle
      checked={optimistic}
      label={optimistic ? "Published" : "Unpublished"}
      onChange={(next) =>
        start(async () => {
          setOptimistic(next);
          await setCohortPublishedAction(cohortId, next);
        })
      }
    />
  );
}
