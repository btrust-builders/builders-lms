import { notFound } from "next/navigation";
import { AdminShell } from "@/components/admin/admin-shell";
import { CohortFacultyCard } from "@/components/admin/cohort/cohort-faculty-card";
import { AdminCohortActions, CohortHeader } from "@/components/admin/cohort/cohort-header";
import { CohortLearnersCard } from "@/components/admin/cohort/cohort-learners-card";
import { CohortStatsRow } from "@/components/admin/cohort/cohort-stats";
import { AlertTriangle } from "@/components/icons";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { getCohortDetail } from "@/lib/api/cohorts";
import { asPageNumber, one, type SearchParams } from "@/lib/search-params";
import { requireAdmin } from "@/lib/session";

export const metadata = { title: "Cohort" };

/**
 * Cohort detail — Figma 12489:90473, from `GET /cohorts/{slug}` and its
 * roster.
 *
 * One long page, not a tabbed one: `?page=` is the only param. It is
 * shape-checked here and CLAMPED by the server, the only side that knows the
 * roster's length — the page renders the number the server settled on.
 *
 * Three states, kept apart: a cohort, no such cohort (a 404 → `notFound()`),
 * and could not ask (anything else → an inline error, never a confident "no
 * such cohort" over an outage).
 */
export default async function CohortDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: SearchParams;
}) {
  const { id } = await params;
  const query = await searchParams;
  const requestedPage = asPageNumber(one(query, "page"));

  // Concurrent, with its own `.catch` — load-bearing for the concurrency, for
  // the reason /admin/pathways spells out.
  const [, detail] = await Promise.all([
    requireAdmin(),
    getCohortDetail(id, requestedPage).catch(() => undefined),
  ]);

  if (detail === null) notFound();
  if (detail === undefined) {
    return (
      <AdminShell pathname="/admin/cohorts" back={{ href: "/admin/cohorts", label: "Back to cohorts" }}>
        <Card className="p-6">
          <EmptyState icon={AlertTriangle} message="Could not load this cohort. Refresh to try again." />
        </Card>
      </AdminShell>
    );
  }

  const { cohort, stats, roster } = detail;
  const hrefFor = (next: number) =>
    next === 1 ? `/admin/cohorts/${cohort.slug}` : `/admin/cohorts/${cohort.slug}?page=${next}`;

  return (
    <AdminShell
      pathname="/admin/cohorts"
      back={{ href: "/admin/cohorts", label: "Back to cohorts" }}
    >
      {/* AdminShell stacks its children with gap-8, so these need no wrapper. */}
      <CohortHeader cohort={cohort} actions={<AdminCohortActions cohort={cohort} />} />
      <CohortStatsRow cohort={cohort} stats={stats} />
      <CohortLearnersCard
        cohortSlug={cohort.slug}
        pathwaySlug={cohort.pathwaySlug}
        learners={roster.learners}
        total={roster.total}
        page={roster.page}
        totalPages={roster.totalPages}
        hrefFor={hrefFor}
      />
      <CohortFacultyCard cohortSlug={cohort.slug} faculty={cohort.faculty} />
    </AdminShell>
  );
}
