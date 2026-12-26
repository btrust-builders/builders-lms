import { redirect } from "next/navigation";

/**
 * `/dashboard/sessions/new` has no screen of its own; the wizard starts at
 * Details. A registered route all the same, so "new" never reaches the
 * sibling `[id]` page (which would 404 it as a malformed id).
 */
export default function ScheduleSessionIndex() {
  redirect("/dashboard/sessions/new/details");
}
