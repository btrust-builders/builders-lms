import { AtRiskCard } from "@/components/admin/analytics/at-risk-card";
import { GradeDistributionCard } from "@/components/admin/analytics/grade-distribution-card";
import { AnalyticsFilters } from "@/components/faculty/analytics/analytics-filters";
import { HomegroupComparisonCard } from "@/components/faculty/analytics/homegroup-comparison-card";
import { FacultyShell } from "@/components/faculty/faculty-shell";
import {
  AlertTriangle,
  BarChartSquare02,
  FileAttachment02,
  Trophy01,
  Users01,
} from "@/components/icons";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { NotTrackedCard } from "@/components/ui/not-tracked-card";
import { StatCard } from "@/components/ui/stat-card";
import { getMyAnalytics, listMyCohorts } from "@/lib/api/faculty";
import { listGroups } from "@/lib/api/groups";
import { facultyStudentHref } from "@/lib/learner-display";
import { one, type SearchParams } from "@/lib/search-params";
import { requireFaculty } from "@/lib/session";
import { NOT_TRACKED } from "@/lib/validation/analytics-options";

export const metadata = { title: "Analytics" };

const TITLE = "Analytics";
const DESCRIPTION = "How your cohort is performing";

/** The tiles the comp draws whose data is recorded nowhere. */
const UNTRACKED_TILES = [
  ["Submission Rate", FileAttachment02],
  ["Average Score", Trophy01],
  ["Attendance", Users01],
] as const;

function LoadError({ what }: { what: string }) {
  return (
    <Card className="p-6">
      <EmptyState icon={AlertTriangle} message={`Could not load ${what}. Refresh to try again.`} />
    </Card>
  );
}

/**
 * The faculty Analytics page — Figma 13728:161120, from
 * `GET /faculty/analytics/overview`: the admin overview's figures over the
 * caller's cohorts' enrolments, narrowed by `?cohort=` and `?group=`.
 *
 * Real: the At-risk tile, Grade Distribution, At-Risk Learners (each row opens
 * the learner's profile) and Homegroup Comparison (the groups' average
 * progress). Submission Rate, Average Score, Attendance, Submissions by Week
 * and Weekly engagement are drawn "Not tracked yet" — no submissions, scores,
 * attendance or activity are recorded — and no tile carries a delta, as no
 * past value is.
 *
 * The overview is read with the slugs as requested, beside the lists. A slug
 * that is not the caller's is the API's 404; only then is it re-read with the
 * slugs the lists allow (a group outside the chosen cohort is dropped), so a
 * stale link costs one more request and nothing else. Without the cohort and
 * homegroup lists the filters cannot show the scope the figures are for, so
 * the page says so rather than draw a select that disagrees with them (the
 * Homegroups rule).
 */
export default async function FacultyAnalyticsPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const query = await searchParams;
  const requestedCohort = one(query, "cohort") || undefined;
  const requestedGroup = one(query, "group") || undefined;

  const [, cohortList, allGroups, requested] = await Promise.all([
    requireFaculty(),
    listMyCohorts().catch(() => null),
    listGroups("faculty").catch(() => null),
    getMyAnalytics(requestedCohort, requestedGroup).catch(() => undefined),
  ]);

  if (!cohortList || !allGroups) {
    return (
      <FacultyShell pathname="/dashboard/analytics" title={TITLE} description={DESCRIPTION}>
        <LoadError what={cohortList ? "your homegroups" : "your cohorts"} />
      </FacultyShell>
    );
  }

  const cohort = cohortList.cohorts.find((c) => c.slug === requestedCohort)?.slug;
  const groups = allGroups.filter((g) => !cohort || g.cohortSlug === cohort);
  let group = requestedGroup;
  let overview = requested;
  if (overview === null) {
    group = groups.find((g) => g.slug === requestedGroup)?.slug;
    overview = await getMyAnalytics(cohort, group).catch(() => undefined);
  }

  return (
    <FacultyShell pathname="/dashboard/analytics" title={TITLE} description={DESCRIPTION}>
      <AnalyticsFilters
        cohorts={cohortList.cohorts}
        groups={groups}
        cohort={cohort}
        group={group}
      />

      {overview ? (
        <>
          <div className="grid grid-cols-4 gap-4">
            {UNTRACKED_TILES.map(([label, icon]) => (
              <StatCard key={label} label={label} value="—" icon={icon} caption={NOT_TRACKED} />
            ))}
            <StatCard
              label="At-risk Learners"
              value={String(overview.atRiskTotal)}
              icon={AlertTriangle}
              tone="red"
              caption="At risk or behind"
            />
          </div>

          {/* The admin Overview's 727 + 360 split, as the comp lays it out. */}
          <div className="grid grid-cols-[727fr_360fr] items-start gap-4">
            <div className="flex flex-col gap-4">
              <NotTrackedCard title="Submissions by Week" icon={FileAttachment02} />
              <div className="grid grid-cols-2 items-start gap-4">
                <HomegroupComparisonCard groups={groups} />
                <NotTrackedCard title="Weekly engagement" icon={BarChartSquare02} />
              </div>
            </div>
            <div className="flex flex-col gap-4">
              <GradeDistributionCard buckets={overview.gradeBuckets} />
              <AtRiskCard
                learners={overview.atRisk}
                total={overview.atRiskTotal}
                hrefFor={facultyStudentHref}
              />
            </div>
          </div>
        </>
      ) : (
        <LoadError what="analytics" />
      )}
    </FacultyShell>
  );
}
