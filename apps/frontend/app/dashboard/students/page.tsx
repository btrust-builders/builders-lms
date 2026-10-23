import { CohortFilterForm } from "@/components/faculty/cohort/cohort-filter-form";
import { FacultyLearnersCard } from "@/components/faculty/cohort/faculty-learners-card";
import { FacultyShell } from "@/components/faculty/faculty-shell";
import { AlertTriangle } from "@/components/icons";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { listMyCohorts, listMyStudentsOrAll } from "@/lib/api/faculty";
import { asPageNumber, one, type SearchParams } from "@/lib/search-params";
import { requireFaculty } from "@/lib/session";

export const metadata = { title: "My Students" };

/**
 * My Students — Figma 13728:147918: every learner across the cohorts this
 * faculty member teaches, from `GET /faculty/students`.
 *
 * `?cohort=` is sent as given, beside the cohort list rather than after it:
 * the API narrows it to the caller's OWN cohorts (lesson 43) and answers 404
 * for an unknown or foreign slug, which falls back to All rather than a 404
 * page (`listMyStudentsOrAll`, shared with a pathway's Roster).
 */
export default async function MyStudentsPage({ searchParams }: { searchParams: SearchParams }) {
  const query = await searchParams;
  const page = asPageNumber(one(query, "page"));

  const requested = one(query, "cohort") || undefined;

  const [, list, { cohort, roster: students }] = await Promise.all([
    requireFaculty(),
    listMyCohorts().catch(() => null),
    listMyStudentsOrAll(requested, page),
  ]);

  const hrefFor = (next: number) => {
    const params = new URLSearchParams();
    if (cohort) params.set("cohort", cohort);
    if (next > 1) params.set("page", String(next));
    const qs = params.toString();
    return qs ? `/dashboard/students?${qs}` : "/dashboard/students";
  };

  return (
    <FacultyShell
      pathname="/dashboard/students"
      title="My Students"
      description="Keep track of all learners assigned to your cohorts."
    >
      {!students ? (
        <Card className="p-6">
          <EmptyState
            icon={AlertTriangle}
            message="Could not load your students. Refresh to try again."
          />
        </Card>
      ) : (
        <FacultyLearnersCard
          title="Students Directory"
          assignLabel="Assign Student"
          searchId="faculty-student-search"
          roster={students}
          hrefFor={hrefFor}
          emptyMessage={
            cohort ? "No learners in this cohort yet" : "No learners in your cohorts yet"
          }
          filter={
            <CohortFilterForm
              action="/dashboard/students"
              cohorts={list?.cohorts ?? []}
              value={cohort}
            />
          }
        />
      )}
    </FacultyShell>
  );
}
