import { notFound } from "next/navigation";
import { CardAction, ExternalLinksCard } from "@/components/admin/pathway/overview-tab";
import { FacultyLearnersCard } from "@/components/faculty/cohort/faculty-learners-card";
import { TeachingTeamCard } from "@/components/faculty/cohort/teaching-team-card";
import { FacultyShell } from "@/components/faculty/faculty-shell";
import { GroupTitle } from "@/components/faculty/group/group-title";
import { AlertTriangle, Link01, Plus } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { listMyCohorts } from "@/lib/api/faculty";
import { getGroupDetail } from "@/lib/api/groups";
import { facultyGroupHref, groupFillLabel, groupFillTone } from "@/lib/group-display";
import { asPageNumber, one, type SearchParams } from "@/lib/search-params";
import { requireFaculty } from "@/lib/session";

export const metadata = { title: "Homegroup" };

const BACK = { href: "/dashboard/groups", label: "Back to homegroups" };

/**
 * One of the caller's homegroups — Figma 13728:182841, from
 * `/faculty/groups/{slug}` and its members. A group in someone else's cohort
 * is the API's 404 and `notFound()` here, like a missing slug.
 *
 * Read-only: the roster (`?page=`), the cohort's teaching team, and the
 * group's Discord channel as its one linked channel. Edit, Delete,
 * Auto-assign, Assign Learners and the channel controls are drawn disabled.
 */
export default async function FacultyGroupPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: SearchParams;
}) {
  const { slug } = await params;
  const page = asPageNumber(one(await searchParams, "page"));

  // The teaching team comes off the caller's cohort list (cached, and the
  // index page's read), fetched beside the group rather than after it.
  const [, detail, cohortList] = await Promise.all([
    requireFaculty(),
    getGroupDetail(slug, page, "faculty").catch(() => undefined),
    listMyCohorts().catch(() => null),
  ]);
  if (detail === null) notFound();
  if (detail === undefined) {
    return (
      <FacultyShell pathname="/dashboard/groups" back={BACK}>
        <Card className="p-6">
          <EmptyState
            icon={AlertTriangle}
            message="Could not load this homegroup. Refresh to try again."
          />
        </Card>
      </FacultyShell>
    );
  }

  const { group, roster } = detail;
  // The group's cohort is one of the caller's (the API checked).
  const cohort = cohortList?.cohorts.find((c) => c.id === group.cohortId);

  return (
    <FacultyShell pathname="/dashboard/groups" back={BACK}>
      <GroupTitle group={group} />

      <FacultyLearnersCard
        title="Roster"
        badge={
          <Badge tone={groupFillTone(group.memberCount, group.capacity)}>
            {groupFillLabel(group.memberCount, group.capacity)}
          </Badge>
        }
        assignLabel="Assign Learners"
        searchId="faculty-group-roster-search"
        roster={roster}
        hrefFor={(next) => facultyGroupHref(group.slug, next)}
        emptyMessage="No learners in this homegroup yet"
      />

      <div className="grid grid-cols-2 items-start gap-4">
        {cohort ? (
          <TeachingTeamCard faculty={cohort.faculty} columns={1} />
        ) : (
          <Card className="p-6">
            <EmptyState
              icon={AlertTriangle}
              message="Could not load the teaching team. Refresh to try again."
            />
          </Card>
        )}
        <ExternalLinksCard
          title="Linked Channels"
          action={<CardAction icon={Plus} label="Add" />}
          empty={<EmptyState icon={Link01} message="No Discord channel linked" />}
          links={
            group.discordChannel
              ? [
                  {
                    id: group.id,
                    title: "Homegroup channel",
                    handle: `#${group.discordChannel}`,
                    actionLabel: "Open",
                  },
                ]
              : []
          }
        />
      </div>
    </FacultyShell>
  );
}
