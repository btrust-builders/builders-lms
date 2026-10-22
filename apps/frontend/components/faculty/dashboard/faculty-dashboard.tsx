import { LatestNoticesCard } from "@/components/admin/dashboard/latest-notices";
import { FacultyShell } from "@/components/faculty/faculty-shell";
import { CohortSummaryCard } from "@/components/faculty/dashboard/cohort-summary-card";
import { HomegroupsCard } from "@/components/faculty/dashboard/homegroups-card";
import { LeaderboardCard } from "@/components/faculty/dashboard/leaderboard-card";
import { QuickLinksCard } from "@/components/faculty/dashboard/quick-links-card";
import { ReviewGuidelinesCard } from "@/components/faculty/dashboard/review-guidelines-card";
import { ReviewQueueCard } from "@/components/faculty/dashboard/review-queue-card";
import { Badge } from "@/components/ui/badge";
import { firstName } from "@/lib/admin-display";
import { getFacultyDashboard, getFacultyNotices } from "@/lib/mock/faculty";
import type { UserResponse } from "@builders-lms/api-types";

/**
 * Faculty dashboard — Figma "Faculty Dashboard > Dashboard" (13728:147419).
 *
 * Every figure is a FIXTURE (lib/mock/faculty.ts) until the backend grows an
 * instructor-scoped endpoint; the greeting and the sidebar account are the only
 * real data. The layout is the admin dashboard's: a full-width cohort card,
 * then a 735/360 split.
 *
 * Latest Notices is the admin card unchanged — the two comps draw it
 * identically (12489:71705 and 13728:147832).
 */
export async function FacultyDashboard({ user }: { user: UserResponse }) {
  // The sidebar badge reads the same `cache`d notice list, so this is one read.
  const [data, noticeList] = await Promise.all([getFacultyDashboard(), getFacultyNotices()]);

  return (
    <FacultyShell
      pathname="/dashboard"
      title={`Welcome back, ${firstName(user.name)} 👋🏽`}
      meta={data.cohorts.map((cohort) => (
        <Badge key={cohort.slug} dot>
          {cohort.title}
        </Badge>
      ))}
    >
      <div className="flex flex-col gap-6">
        <CohortSummaryCard cohort={data.featured} />
        <div className="grid grid-cols-[735fr_360fr] items-start gap-4">
          <div className="flex min-w-0 flex-col gap-6">
            <QuickLinksCard pendingReviews={data.featured.pendingReviews} cohorts={data.cohorts.length} />
            <ReviewQueueCard items={data.reviewQueue} pendingReviews={data.featured.pendingReviews} />
            <div className="grid grid-cols-2 items-start gap-4">
              <HomegroupsCard groups={data.homegroups} />
              <LeaderboardCard entries={data.leaderboard} />
            </div>
          </div>
          <div className="flex min-w-0 flex-col gap-6">
            <LatestNoticesCard notices={noticeList.notices} />
            <ReviewGuidelinesCard />
          </div>
        </div>
      </div>
    </FacultyShell>
  );
}
