"use client";

import { useState } from "react";
import { Toggle } from "@/components/ui/toggle";

/**
 * The Published / Unpublished switch in the pathway header.
 *
 * Local state only: there is no endpoint to publish against, so the switch
 * moves and nothing is saved. It is left operable rather than disabled because
 * the two labels are the design's way of showing which state a pathway is in,
 * and freezing it would hide half of that.
 */
export function PublishToggle({ published }: { published: boolean }) {
  const [on, setOn] = useState(published);
  return <Toggle checked={on} onChange={setOn} label={on ? "Published" : "Unpublished"} />;
}
