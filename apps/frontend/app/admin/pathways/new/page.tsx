import { redirect } from "next/navigation";

/**
 * `/admin/pathways/new` has no screen of its own; the wizard starts at Details.
 *
 * This file is load-bearing rather than tidy. Without a page here the segment
 * is not a registered route, so `/admin/pathways/new` falls through to the
 * sibling `[id]` route, `getPathwayDetail("new")` returns null and the wizard's
 * own URL 404s. It is also why `"new"` is a reserved slug in lib/mock/pathways.
 */
export default function CreatePathwayIndex() {
  redirect("/admin/pathways/new/details");
}
