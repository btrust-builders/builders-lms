"use client";

import { setPathwayStatusAction } from "@/app/actions/pathways";
import { PublishSwitch } from "@/components/admin/publish-switch";

/**
 * The Published / Unpublished switch in the pathway header.
 *
 * "Unpublished" is the design's word for `Draft`. The status column holds
 * three values and this switch reaches two of them; Archive is the button
 * beside it.
 */
export function PublishToggle({
  pathwayId,
  published,
}: {
  pathwayId: string;
  published: boolean;
}) {
  return (
    <PublishSwitch
      published={published}
      onToggle={(next) => setPathwayStatusAction(pathwayId, next ? "Published" : "Draft")}
    />
  );
}
