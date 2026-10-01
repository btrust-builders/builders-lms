import { redirect } from "next/navigation";

/**
 * `/admin/pathways/new` has no screen of its own; the wizard starts at Details.
 *
 * This file is load-bearing rather than tidy. Without a page here the segment
 * is not a registered route, so `/admin/pathways/new` falls through to the
 * sibling `[id]` route, `GET /pathways/new` 404s and the wizard's own URL with
 * it. It is also why `"new"` is a reserved slug — see `RESERVED_SLUGS` in
 * `apps/backend/src/models/pathway.rs`.
 */
export default function CreatePathwayIndex() {
  redirect("/admin/pathways/new/details");
}
