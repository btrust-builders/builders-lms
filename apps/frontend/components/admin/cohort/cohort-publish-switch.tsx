"use client";

import { setCohortPublishedAction } from "@/app/actions/cohorts";
import { PublishSwitch } from "@/components/admin/publish-switch";

/** The Published switch in the cohort detail header — Figma 12489:90473. */
export function CohortPublishSwitch({
  cohortSlug,
  published,
}: {
  cohortSlug: string;
  published: boolean;
}) {
  return (
    <PublishSwitch
      published={published}
      onToggle={(next) => setCohortPublishedAction(cohortSlug, next)}
    />
  );
}
