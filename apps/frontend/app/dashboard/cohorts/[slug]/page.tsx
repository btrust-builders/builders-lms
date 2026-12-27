import { notFound } from "next/navigation";
import { CohortHeader } from "@/components/admin/cohort/cohort-header";
import { CohortFigures } from "@/components/faculty/cohort/cohort-figures";
import { FacultyLearnersCard } from "@/components/faculty/cohort/faculty-learners-card";
import { TeachingTeamCard } from "@/components/faculty/cohort/teaching-team-card";
import { WeekTimeline } from "@/components/faculty/cohort/week-timeline";
import { HomegroupsCard } from "@/components/faculty/dashboard/homegroups-card";
import { ReviewQueueCard } from "@/components/faculty/dashboard/review-queue-card";
import { FacultyShell } from "@/components/faculty/faculty-shell";
import { UpcomingSessionsCard } from "@/components/faculty/sessions/upcoming-sessions-card";
import { AlertTriangle, ListBulleted, UsersCheck } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { LoadError } from "@/components/ui/load-error";
import { NotTrackedCard } from "@/components/ui/not-tracked-card";
import { Tabs } from "@/components/ui/tabs";
import {
  getMyCohort,
  getMyCohortAttendance,
  getMyCohortSessions,
  getMySubmissionsOverview,
  listMyCohortGroups,
  listMyCohortLearners,
} from "@/lib/api/faculty";
import { asPageNumber, one, type SearchParams } from "@/lib/search-params";
import { requireFaculty } from "@/lib/session";
import { submissionsHref } from "@/lib/submission-display";
import { asFacultyCohortTab, type FacultyCohortTab } from "@/lib/validation/cohort-options";

export const metadata = { title: "Cohort" };

/**
 * A faculty member's cohort — Figma 13728:170109 (Overview), 13728:170923
 * (Roster), 13728:171516 (Scheduled Sessions) and 13728:172181 (Submissions),
 * from `GET /faculty/cohorts/{slug}` plus whatever the open tab draws: the
 * groups on Overview, one roster page on Roster, the review queue (the
 * dashboard's card, over this cohort) on Submissions, its upcoming sessions on
 * Scheduled Sessions (`GET /faculty/cohorts/{slug}/sessions`). No tab pays for another's request; the Attendance tile's
 * own small read (`GET /faculty/cohorts/{slug}/attendance`) runs on every tab.
 * The Roster badge reads `cohort.enrolled`, which is the roster's count.
 *
 * On Overview, the week-by-week table and Cohort Health say "Not tracked yet":
 * there is no data behind them. The comp's Linked Channels panel is left out
 * until there is a pathway channel to list beside the groups' ones.
 *
 * Someone else's cohort is a 404 from the API and `notFound()` here — the same
 * page a missing slug gets.
 */
export default async function FacultyCohortPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: SearchParams;
}) {
  const { slug } = await params;
  const query = await searchParams;
  const tab = asFacultyCohortTab(one(query, "tab"));
  const page = asPageNumber(one(query, "page"));

  const [, detail, attendance, sessions, groups, roster, submissions] = await Promise.all([
    requireFaculty(),
    getMyCohort(slug).catch(() => undefined),
    getMyCohortAttendance(slug).catch(() => null),
    tab === "sessions" ? getMyCohortSessions(slug).catch(() => null) : null,
    tab === "overview" ? listMyCohortGroups(slug).catch(() => null) : null,
    tab === "roster" ? listMyCohortLearners(slug, page).catch(() => null) : null,
    tab === "submissions" ? getMySubmissionsOverview(slug).catch(() => null) : null,
  ]);

  const back = { href: "/dashboard/cohorts", label: "Back to cohorts" };
  if (detail === null) notFound();
  if (detail === undefined) {
    return (
      <FacultyShell pathname="/dashboard/cohorts" back={back}>
        <Card className="p-6">
          <EmptyState
            icon={AlertTriangle}
            message="Could not load this cohort. Refresh to try again."
          />
        </Card>
      </FacultyShell>
    );
  }

  const { cohort, stats } = detail;
  const href = (to: FacultyCohortTab, page = 1) => {
    const base = `/dashboard/cohorts/${cohort.slug}`;
    if (to === "overview") return base;
    return page === 1 ? `${base}?tab=${to}` : `${base}?tab=${to}&page=${page}`;
  };

  return (
    <FacultyShell pathname="/dashboard/cohorts" back={back}>
      <CohortHeader
        cohort={cohort}
        actions={
          <>
            {/* No messaging surface, and managing a cohort is an admin act. */}
            <Button variant="secondary" size="sm" disabled>
              Message cohort
            </Button>
            <Button size="sm" disabled>
              Manage cohort
            </Button>
          </>
        }
      />
      <CohortFigures
        cohort={cohort}
        stats={stats}
        attendance={attendance}
      />
      <Tabs
        aria-label="Cohort sections"
        active={tab}
        items={[
          { key: "overview", label: "Overview", href: href("overview") },
          {
            key: "roster",
            label: "Roster",
            href: href("roster"),
            badge: <Badge>{cohort.enrolled}</Badge>,
          },
          { key: "sessions", label: "Scheduled Sessions", href: href("sessions") },
          { key: "submissions", label: "Submissions", href: href("submissions") },
        ]}
      />

      {tab === "sessions" ? (
        sessions ? (
          <UpcomingSessionsCard
            upcoming={sessions}
            now={new Date()}
            hero
            // A finished cohort takes no new sessions, so the wizard starts blank.
            cohort={
              cohort.status === "completed"
                ? undefined
                : { slug: cohort.slug, title: cohort.title, startDate: cohort.startDate, endDate: cohort.endDate }
            }
          />
        ) : (
          <LoadError what="this cohort's sessions" />
        )
      ) : tab === "submissions" ? (
        <ReviewQueueCard
          overview={submissions}
          viewAllHref={submissionsHref({ cohort: cohort.slug })}
        />
      ) : tab === "roster" ? (
        roster ? (
          <FacultyLearnersCard
            title="Cohort Learners"
            assignLabel="Assign Learners"
            searchId="faculty-cohort-learner-search"
            roster={roster}
            hrefFor={(next) => href("roster", next)}
            emptyMessage="No learners in this cohort yet"
          />
        ) : (
          <Card className="p-6">
            <EmptyState
              icon={AlertTriangle}
              message="Could not load the roster. Refresh to try again."
            />
          </Card>
        )
      ) : (
        <div className="grid grid-cols-[735fr_360fr] items-start gap-4">
          <div className="flex min-w-0 flex-col gap-6">
            <WeekTimeline cohort={cohort} />
            <NotTrackedCard title="Week by week" icon={ListBulleted} />
            <TeachingTeamCard faculty={cohort.faculty} />
          </div>
          <div className="flex min-w-0 flex-col gap-6">
            <HomegroupsCard groups={groups} cohortSlug={cohort.slug} />
            <NotTrackedCard title="Cohort Health" icon={UsersCheck} />
          </div>
        </div>
      )}
    </FacultyShell>
  );
}
