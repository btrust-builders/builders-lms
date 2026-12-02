import { HomegroupsCard } from "@/components/faculty/dashboard/homegroups-card";
import { FacultyShell } from "@/components/faculty/faculty-shell";
import { AttendanceByWeekCard } from "@/components/faculty/sessions/attendance-by-week-card";
import { ChecklistCard } from "@/components/faculty/sessions/checklist-card";
import { PastSessionsTable } from "@/components/faculty/sessions/past-sessions-table";
import { UpcomingSessionsCard } from "@/components/faculty/sessions/upcoming-sessions-card";
import { Download01, VideoRecorder } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { LoadError } from "@/components/ui/load-error";
import { Pagination } from "@/components/ui/pagination";
import {
  getMySessionsOverview,
  listMyCohortGroups,
  listMyPastSessions,
} from "@/lib/api/faculty";
import { sessionsHref } from "@/lib/live-session-display";
import { asPageNumber, one, type SearchParams } from "@/lib/search-params";
import { requireFaculty } from "@/lib/session";

export const metadata = { title: "Live Sessions" };

const PATH = "/dashboard/sessions";
const TITLE = "Live Sessions";
const DESCRIPTION = "Schedule, run and follow up on cohort sessions";

/**
 * Live Sessions — Figma 13728:165017: the caller's cohorts' sessions, from
 * `GET /faculty/sessions/overview` (Upcoming Sessions, Attendance by Week,
 * Before the next session) and `GET /faculty/sessions` (Past Sessions,
 * `?page=`, clamped by the server).
 *
 * Attendance by Week and Breakout Groups describe ONE cohort — the API's
 * `chartCohort`, the one with the latest register — and say which. Breakout
 * Groups is the dashboard's homegroups card over that cohort: a session's
 * breakouts are its cohort's homegroups. Its groups follow the overview, so
 * they are read after it.
 *
 * Drawn disabled: Sync calendar, Schedule session (the wizard is the next
 * slice) and Export attendance. The comp's View all is not drawn: Past
 * Sessions pages here instead.
 */
export default async function LiveSessionsPage({ searchParams }: { searchParams: SearchParams }) {
  const page = asPageNumber(one(await searchParams, "page"));
  const [, overview, past] = await Promise.all([
    requireFaculty(),
    getMySessionsOverview().catch(() => undefined),
    listMyPastSessions(undefined, page).catch(() => undefined),
  ]);
  const chartCohort = overview?.chartCohort ?? null;
  const groups = chartCohort ? await listMyCohortGroups(chartCohort.slug).catch(() => null) : [];
  const now = new Date();

  return (
    <FacultyShell pathname={PATH} title={TITLE} description={DESCRIPTION}>
      <div className="grid grid-cols-[735fr_360fr] items-start gap-4">
        <div className="flex min-w-0 flex-col gap-6">
          {overview ? (
            <UpcomingSessionsCard
              sessions={overview.upcoming}
              total={overview.upcomingTotal}
              now={now}
            />
          ) : (
            <LoadError what="the upcoming sessions" />
          )}

          {past ? (
            <Card className="overflow-hidden">
              <div className="px-6 pt-6 pb-4">
                <CardHeader
                  title="Past Sessions"
                  badge={<Badge>{past.total}</Badge>}
                  actions={
                    <Button variant="secondary" size="sm" disabled>
                      <Download01 className="size-5" />
                      Export attendance
                    </Button>
                  }
                  divider
                />
              </div>
              {past.rows.length === 0 ? (
                <div className="px-6 pb-6">
                  <EmptyState icon={VideoRecorder} message="No sessions held yet" />
                </div>
              ) : (
                <>
                  <PastSessionsTable rows={past.rows} />
                  {past.totalPages > 1 ? (
                    <Pagination
                      page={past.page}
                      totalPages={past.totalPages}
                      hrefFor={(next) => sessionsHref({ page: next })}
                    />
                  ) : null}
                </>
              )}
            </Card>
          ) : (
            <LoadError what="the past sessions" />
          )}
        </div>

        <div className="flex min-w-0 flex-col gap-6">
          {overview ? (
            <>
              <AttendanceByWeekCard weeks={overview.weeks} cohort={chartCohort} />
              {chartCohort ? (
                <HomegroupsCard
                  title="Breakout Groups"
                  groups={groups}
                  cohortSlug={chartCohort.slug}
                />
              ) : null}
              <ChecklistCard
                title="Before the next session"
                items={overview.nextChecklist}
                emptyMessage="No session coming up"
              />
            </>
          ) : (
            <LoadError what="the attendance figures" />
          )}
        </div>
      </div>
    </FacultyShell>
  );
}
