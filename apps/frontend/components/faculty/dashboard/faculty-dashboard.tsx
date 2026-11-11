import { LatestNoticesCard } from "@/components/admin/dashboard/latest-notices";
import { FacultyShell } from "@/components/faculty/faculty-shell";
import { CohortSummaryCard } from "@/components/faculty/dashboard/cohort-summary-card";
import { HomegroupsCard } from "@/components/faculty/dashboard/homegroups-card";
import { LeaderboardCard } from "@/components/faculty/dashboard/leaderboard-card";
import { QuickLinksCard } from "@/components/faculty/dashboard/quick-links-card";
import { ReviewGuidelinesCard } from "@/components/faculty/dashboard/review-guidelines-card";
import { ReviewQueueCard } from "@/components/faculty/dashboard/review-queue-card";
import { Award01 } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { firstName } from "@/lib/admin-display";
import {
  getMyCohort,
  getMySubmissionsOverview,
  listMyCohortGroups,
  listMyCohorts,
} from "@/lib/api/faculty";
import { listNotices } from "@/lib/api/notices";
import { FACULTY_LEADERBOARD } from "@/lib/mock/faculty";
import { submissionsHref } from "@/lib/submission-display";
import type { UserResponse } from "@builders-lms/api-types";

/**
 * Faculty dashboard — Figma "Faculty Dashboard > Dashboard" (13728:147419).
 *
 * The cohorts, the featured cohort's figures and its homegroups are real, from
 * `/faculty/cohorts`; the notices from `/faculty/notices`; the review queue and
 * the pending counts from `/faculty/submissions/overview`. The leaderboard is
 * still a FIXTURE (lib/mock/faculty.ts) — it ranks learners by a score no
 * rule defines yet. The layout is the admin dashboard's: a full-width cohort
 * card, then a 735/360 split.
 *
 * The queue and the Review Submissions link count every cohort the caller
 * teaches; the cohort card counts its own cohort, from the same overview's
 * `byCohort`. The featured cohort is the first live one, else the first; its
 * figures and groups need its slug, so they follow the list rather than
 * running beside it. Figures that fail to load read "—", not a 0 that looks
 * like a real value.
 *
 * Latest Notices is the admin card unchanged — the two comps draw it
 * identically (12489:71705 and 13728:147832).
 */
export async function FacultyDashboard({ user }: { user: UserResponse }) {
  // The sidebar badge reads the same `cache`d notice list, so this is one read.
  const [list, noticeList, overview] = await Promise.all([
    listMyCohorts().catch(() => null),
    listNotices("faculty").catch(() => null),
    getMySubmissionsOverview().catch(() => null),
  ]);
  const cohorts = list?.cohorts ?? [];
  const featured = cohorts.find((c) => c.status === "live") ?? cohorts[0];
  const [detail, groups] = featured
    ? await Promise.all([
        getMyCohort(featured.slug).catch(() => null),
        listMyCohortGroups(featured.slug).catch(() => null),
      ])
    : // No featured cohort: a loaded list with none in it has no homegroups to
      // show; a list that failed has unknown ones — `null`, the card's error.
      [null, list ? [] : null];
  const featuredPending = overview?.byCohort.find((c) => c.cohortSlug === featured?.slug) ?? null;

  return (
    <FacultyShell
      pathname="/dashboard"
      title={`Welcome back, ${firstName(user.name)} 👋🏽`}
      meta={cohorts.map((cohort) => (
        <Badge key={cohort.slug} dot>
          {cohort.title}
        </Badge>
      ))}
    >
      <div className="flex flex-col gap-6">
        {featured ? (
          <CohortSummaryCard
            cohort={featured}
            averageProgress={detail?.stats.averageProgress ?? null}
            pending={featuredPending}
          />
        ) : (
          <Card className="p-6">
            <EmptyState
              icon={Award01}
              message={
                list ? "You are not assigned to any cohort yet." : "Could not load your cohorts."
              }
            />
          </Card>
        )}
        <div className="grid grid-cols-[735fr_360fr] items-start gap-4">
          <div className="flex min-w-0 flex-col gap-6">
            <QuickLinksCard
              pendingReviews={overview?.pendingCount ?? null}
              cohorts={cohorts.length}
            />
            <ReviewQueueCard overview={overview} viewAllHref={submissionsHref()} />
            <div className="grid grid-cols-2 items-start gap-4">
              <HomegroupsCard groups={groups} cohortSlug={featured?.slug} />
              <LeaderboardCard entries={FACULTY_LEADERBOARD} />
            </div>
          </div>
          <div className="flex min-w-0 flex-col gap-6">
            <LatestNoticesCard notices={noticeList?.notices ?? null} />
            <ReviewGuidelinesCard />
          </div>
        </div>
      </div>
    </FacultyShell>
  );
}
