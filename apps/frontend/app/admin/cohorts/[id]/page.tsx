import { notFound } from "next/navigation";
import { AdminShell } from "@/components/admin/admin-shell";
import { CohortFacultyCard } from "@/components/admin/cohort/cohort-faculty-card";
import { CohortHeader } from "@/components/admin/cohort/cohort-header";
import { CohortLearnersCard } from "@/components/admin/cohort/cohort-learners-card";
import { CohortStatsRow } from "@/components/admin/cohort/cohort-stats";
import { cohortLearnerPages, getCohortDetail } from "@/lib/mock/cohorts";
import { ensureGroupsSeeded } from "@/lib/mock/groups";
import { asPage, one, type SearchParams } from "@/lib/search-params";
import { requireAdmin } from "@/lib/session";

export const metadata = { title: "Cohort" };

/**
 * Cohort detail — Figma 12489:90473.
 *
 * One long page, not a tabbed one. That is the comp's shape and it removes most
 * of what the pathway detail needs: no `?mode=`/`?tab=`, no `href(next)`
 * builder carrying two selections across each other, no conditional tab body,
 * and one search-field id instead of one per tab. `?page=` is the only param.
 */
export default async function CohortDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: SearchParams;
}) {
  // The page guards itself — app/admin/layout.tsx is a backstop, not a gate.
  await requireAdmin();
  // The roster's Homegroup column is owned by lib/mock/groups.ts; this makes
  // sure it has decided who is in what before the column is read.
  ensureGroupsSeeded();

  const { id } = await params;
  const query = await searchParams;
  // Narrowed against this record's page count, not just against "is a number":
  // ?page=999 clamps to the last page rather than rendering an empty table.
  const page = asPage(one(query, "page"), cohortLearnerPages(id));

  const detail = getCohortDetail(id, page);
  if (!detail) notFound();

  const { cohort, stats, faculty, learners, learnerTotal, learnerPages } = detail;
  const hrefFor = (next: number) =>
    next === 1 ? `/admin/cohorts/${cohort.slug}` : `/admin/cohorts/${cohort.slug}?page=${next}`;

  return (
    <AdminShell
      pathname="/admin/cohorts"
      back={{ href: "/admin/cohorts", label: "Back to cohorts" }}
    >
      {/* AdminShell stacks its children with gap-8, so these need no wrapper. */}
      <CohortHeader
        cohort={cohort}
        learnerCount={stats.totalLearners}
        facultyCount={faculty.length}
      />
      <CohortStatsRow stats={stats} facultyCount={faculty.length} />
      <CohortLearnersCard
        cohortId={cohort.id}
        learners={learners}
        total={learnerTotal}
        page={page}
        totalPages={learnerPages}
        hrefFor={hrefFor}
      />
      <CohortFacultyCard cohortId={cohort.id} faculty={faculty} />
    </AdminShell>
  );
}
