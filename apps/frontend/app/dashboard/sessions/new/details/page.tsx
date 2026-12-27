import { DetailsStep } from "@/components/faculty/sessions/wizard/details-step";
import { listMyCohorts } from "@/lib/api/faculty";
import { requireFaculty } from "@/lib/session";

/**
 * Step 1, Details — Figma 13728:174368. A server page only to read the
 * caller's cohorts for the Cohort select: those still running or to come,
 * since a session must fall within its cohort's dates.
 */
export default async function ScheduleDetailsPage() {
  const [, list] = await Promise.all([requireFaculty(), listMyCohorts().catch(() => null)]);
  const cohorts = (list?.cohorts ?? [])
    .filter((cohort) => cohort.status !== "completed")
    .map(({ slug, title, startDate, endDate }) => ({ slug, title, startDate, endDate }));
  return <DetailsStep cohorts={cohorts} failed={list === null} />;
}
