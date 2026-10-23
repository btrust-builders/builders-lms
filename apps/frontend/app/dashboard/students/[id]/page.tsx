import { notFound } from "next/navigation";
import { TeachingTeamCard } from "@/components/faculty/cohort/teaching-team-card";
import { FacultyShell } from "@/components/faculty/faculty-shell";
import { FlagCard } from "@/components/faculty/student/flag-card";
import { HomegroupMembersCard } from "@/components/faculty/student/homegroup-members-card";
import { ProfilePanel } from "@/components/faculty/student/profile-panel";
import { StudentHeader } from "@/components/faculty/student/student-header";
import { AlertTriangle, BarChartSquare02 } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { NotTrackedCard } from "@/components/ui/not-tracked-card";
import { FigureCard } from "@/components/ui/stat-card";
import { relativeAge } from "@/lib/admin-display";
import { getMyStudent } from "@/lib/api/faculty";
import { isUuid } from "@/lib/search-params";
import { requireFaculty } from "@/lib/session";
import { NOT_TRACKED } from "@/lib/validation/analytics-options";
import { FLAG_BLOCKED_REASONS } from "@/lib/validation/learner-options";

export const metadata = { title: "Student profile" };

const BACK = { href: "/dashboard/students", label: "Back to students" };

/**
 * The faculty Student profile — Figma 13728:181687, opened from View profile
 * on any faculty roster row. `[id]` is the ENROLMENT id the row carries: one
 * learner on one pathway, in one of the caller's cohorts. Someone else's
 * learner is the API's 404 and `notFound()` here, like a missing id.
 *
 * Real: the header, the Profile panel (what onboarding collected), the
 * teaching team, the homegroup and its members, and Flag at-risk, which
 * writes. Not tracked: the weekly module tracker and the Progress Summary's
 * two figures — no per-week progress or submissions are recorded.
 *
 * One read: the profile carries the cohort's faculty and whether the learner
 * can be flagged, so the page neither waits on a second request nor
 * re-derives the flag rule.
 */
export default async function StudentProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  // A malformed id is a 404 like a missing one — not the API's 400 shown as
  // "could not load", which a refresh can never fix.
  if (!isUuid(id)) notFound();
  const [, profile] = await Promise.all([
    requireFaculty(),
    getMyStudent(id).catch(() => undefined),
  ]);

  if (profile === null) notFound();
  if (profile === undefined) {
    return (
      <FacultyShell pathname="/dashboard/students" back={BACK}>
        <Card className="p-6">
          <EmptyState
            icon={AlertTriangle}
            message="Could not load this learner. Refresh to try again."
          />
        </Card>
      </FacultyShell>
    );
  }

  const blockedReason = profile.canFlag
    ? null
    : (FLAG_BLOCKED_REASONS[profile.learner.status] ?? "This learner cannot be flagged.");

  return (
    <FacultyShell pathname="/dashboard/students" back={BACK}>
      <StudentHeader learner={profile.learner} />

      <div className="grid grid-cols-[735fr_360fr] items-start gap-4">
        <div className="flex min-w-0 flex-col gap-6">
          <NotTrackedCard title="Weekly Module Progress Tracker" icon={BarChartSquare02} />
          <Card className="flex flex-col gap-4 p-6">
            <CardHeader
              title="Progress Summary"
              actions={
                <Button variant="link" size="inline" disabled>
                  View
                </Button>
              }
            />
            <div className="grid grid-cols-2 gap-4">
              <FigureCard label="Assignments Submitted" value="—" caption={NOT_TRACKED} />
              <FigureCard label="Score Average" value="—" caption={NOT_TRACKED} />
            </div>
          </Card>
          <TeachingTeamCard
            faculty={profile.faculty}
            title="Assigned Faculty / Mentor"
            columns={1}
          />
          <HomegroupMembersCard group={profile.group} />
        </div>

        <div className="flex min-w-0 flex-col gap-6">
          <ProfilePanel profile={profile} />
          <FlagCard
            enrolmentId={id}
            blockedReason={blockedReason}
            history={profile.flags.map((flag) => ({ ...flag, age: relativeAge(flag.createdAt) }))}
          />
        </div>
      </div>
    </FacultyShell>
  );
}
