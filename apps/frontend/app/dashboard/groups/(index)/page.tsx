import { FacultyLearnersCard } from "@/components/faculty/cohort/faculty-learners-card";
import { FacultyShell } from "@/components/faculty/faculty-shell";
import { HomegroupCard } from "@/components/faculty/group/homegroup-card";
import { AlertTriangle, Folder, Plus, Stars02 } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Tabs, type TabItem } from "@/components/ui/tabs";
import { plural } from "@/lib/analytics-display";
import { listMyCohorts, listMyStudentsOrAll } from "@/lib/api/faculty";
import { listGroups } from "@/lib/api/groups";
import { facultyGroupsHref } from "@/lib/group-display";
import { asPageNumber, one, type SearchParams } from "@/lib/search-params";
import { requireFaculty } from "@/lib/session";

export const metadata = { title: "Homegroups" };

const TITLE = "Homegroups";
const DESCRIPTION = "Small groups inside your cohorts — membership and channels";

/**
 * The faculty Homegroups page — Figma 13728:149384, from `GET /faculty/groups`:
 * the homegroups of the cohorts this faculty member teaches (Active
 * assignments only), and their learners who are in none.
 *
 * `?cohort=` picks a tab, narrowed against the caller's own cohorts (an
 * unknown slug falls back to All); the grid is filtered here, as on the admin
 * index, and the Unassigned learners table follows the same tab. Without the
 * cohort list the tab cannot be told, so the page says so rather than show
 * All over a table the API has narrowed to the requested cohort. Read-only:
 * Auto-generate, Create Group, Assign selected and the row-level assigns are
 * drawn disabled — changing a group is an admin act.
 */
export default async function FacultyGroupsPage({ searchParams }: { searchParams: SearchParams }) {
  const query = await searchParams;
  const requested = one(query, "cohort") ?? "";
  const page = asPageNumber(one(query, "page"));

  // All four at once: the unassigned read takes the requested slug as given —
  // the API narrows it to the caller's cohorts and a foreign one falls back to
  // All, the same answer the tab below arrives at.
  const [, cohortList, allGroups, { roster: unassigned }] = await Promise.all([
    requireFaculty(),
    listMyCohorts().catch(() => null),
    listGroups("faculty").catch(() => null),
    listMyStudentsOrAll(requested || undefined, page, { unassigned: true }),
  ]);
  if (!cohortList) {
    return (
      <FacultyShell pathname="/dashboard/groups" title={TITLE} description={DESCRIPTION}>
        <Card className="p-6">
          <EmptyState
            icon={AlertTriangle}
            message="Could not load your cohorts. Refresh to try again."
          />
        </Card>
      </FacultyShell>
    );
  }
  const { cohorts } = cohortList;
  const cohort = cohorts.find((c) => c.slug === requested) ?? null;
  const groups = cohort ? allGroups?.filter((g) => g.cohortSlug === cohort.slug) : allGroups;

  const groupCount = groups?.length ?? 0;
  const cohortCount = cohort ? 1 : new Set(groups?.map((g) => g.cohortId)).size;
  const tabs: TabItem[] = [
    { key: "", label: "All", href: facultyGroupsHref() },
    ...cohorts.map((c) => ({ key: c.slug, label: c.title, href: facultyGroupsHref(c.slug) })),
  ];

  return (
    <FacultyShell pathname="/dashboard/groups" title={TITLE} description={DESCRIPTION}>
      <Card>
        <div className="flex flex-col gap-4 px-6 pt-6">
          <CardHeader
            title="Live Cohort Homegroups"
            badge={
              <Badge>
                {plural(cohortCount, "cohort")} • {plural(groupCount, "homegroup")}
              </Badge>
            }
            actions={
              <>
                <Button variant="secondary" size="sm" disabled>
                  <Stars02 className="size-5" />
                  Auto-generate
                </Button>
                <Button size="sm" disabled>
                  <Plus className="size-5" />
                  Create Group
                </Button>
              </>
            }
            divider
          />
          <Tabs
            items={tabs}
            active={cohort?.slug ?? ""}
            aria-label="Cohort"
            className="overflow-x-auto"
          />
        </div>

        {groups == null ? (
          <div className="p-6">
            <EmptyState
              icon={AlertTriangle}
              message="Could not load your homegroups. Refresh to try again."
            />
          </div>
        ) : groups.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={Folder}
              message={cohort ? `${cohort.title} has no homegroups yet` : "No homegroups yet"}
            />
          </div>
        ) : (
          <div className="grid grid-cols-2 items-start gap-4 p-6">
            {groups.map((group) => (
              <HomegroupCard key={group.id} group={group} />
            ))}
          </div>
        )}
      </Card>

      {unassigned ? (
        <FacultyLearnersCard
          title="Unassigned learners"
          assignLabel="Assign selected"
          searchId="faculty-unassigned-search"
          roster={unassigned}
          hrefFor={(next) => facultyGroupsHref(cohort?.slug, next)}
          emptyMessage={
            cohort ? `Everyone in ${cohort.title} is in a homegroup` : "Everyone is in a homegroup"
          }
        />
      ) : (
        <Card className="p-6">
          <EmptyState
            icon={AlertTriangle}
            message="Could not load unassigned learners. Refresh to try again."
          />
        </Card>
      )}
    </FacultyShell>
  );
}
