import { AdminShell } from "@/components/admin/admin-shell";
import { AutoGenerateMenu } from "@/components/admin/group/auto-generate-menu";
import { CreateGroupButton } from "@/components/admin/group/create-group-dialog";
import { GroupCard } from "@/components/admin/group/group-card";
import { AlertTriangle, Folder } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Tabs, type TabItem } from "@/components/ui/tabs";
import { listCohorts } from "@/lib/api/cohorts";
import { listGroups } from "@/lib/api/groups";
import { plural } from "@/lib/analytics-display";
import { one, type SearchParams } from "@/lib/search-params";
import { requireAdmin } from "@/lib/session";

export const metadata = { title: "Groups" };

/**
 * Live Cohort Groups — Figma "Admin Dashboard > Groups" (12489:72409).
 *
 * A two-up grid of group cards, filtered by a cohort tab bar, from
 * `GET /groups` and `GET /cohorts`.
 *
 * The tab bar is the shared `Tabs` in its `underline` skin rather than a new
 * control: the comp's selected tab is a secondary-500 label over a gray rule,
 * which is exactly what that variant draws, and being href-driven keeps this
 * page a server component.
 *
 * The frame also contains a search+filter row and four KPI tiles, both marked
 * hidden — discarded variants rather than states, so neither is built. Nor is
 * pagination: the comp draws none.
 */
export default async function AdminGroupsPage({ searchParams }: { searchParams: SearchParams }) {
  const query = await searchParams;
  const requested = one(query, "cohort") ?? "";

  // Concurrent, each with its own `.catch` — load-bearing for the
  // concurrency, for the reasons /admin/pathways spells out. The cohort list
  // is the tab bar and the dialogs' cohort select.
  const [, cohortList, allGroups] = await Promise.all([
    requireAdmin(),
    listCohorts().catch(() => null),
    listGroups().catch(() => null),
  ]);
  const cohorts = cohortList?.cohorts ?? [];

  // Narrowed against the real cohorts: an unrecognised slug falls back to All
  // rather than selecting a tab that is nowhere on the page. Filtered here,
  // not by the API — the list is unpaged, and All needs every row anyway.
  const cohort = cohorts.find((c) => c.slug === requested) ?? null;
  const groups = cohort ? allGroups?.filter((g) => g.cohortSlug === cohort.slug) : allGroups;

  const groupCount = groups?.length ?? 0;
  const cohortCount = cohort ? 1 : new Set(groups?.map((g) => g.cohortId)).size;
  const cohortOptions = cohorts.map((c) => ({ value: c.slug, label: c.title }));

  const tabs: TabItem[] = [
    { key: "", label: "All", href: "/admin/groups" },
    ...cohorts.map((c) => ({
      key: c.slug,
      label: c.title,
      href: `/admin/groups?cohort=${c.slug}`,
    })),
  ];

  return (
    <AdminShell
      pathname="/admin/groups"
      title="Live Cohort Groups"
      description="Review and assign learners into collaborative study groups"
    >
      <Card>
        <div className="flex flex-col gap-4 px-6 pt-6">
          <CardHeader
            title="Live Cohort Homegroups"
            badge={
              <Badge>
                {/* Scoped to the selected tab, so the badge cannot describe a
                    wider set than the grid under it. When a cohort is selected
                    the cohort count is that one cohort rather than a count of
                    the rows — "0 cohorts" while standing on a cohort's own tab
                    reads like the cohort is missing. */}
                {plural(cohortCount, "cohort")} • {plural(groupCount, "homegroup")}
              </Badge>
            }
            actions={
              <>
                <AutoGenerateMenu
                  cohortOptions={cohortOptions}
                  defaultCohortSlug={cohort?.slug}
                />
                <CreateGroupButton size="sm" cohortOptions={cohortOptions} />
              </>
            }
            divider
          />
          {/* A runtime-created cohort with a long title would otherwise widen
              the row past the card. */}
          <Tabs
            items={tabs}
            active={cohort?.slug ?? ""}
            aria-label="Cohort"
            className="overflow-x-auto"
          />
        </div>

        {groups == null ? (
          <div className="p-6">
            <EmptyState icon={AlertTriangle} message="Could not load groups. Refresh to try again." />
          </div>
        ) : groups.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={Folder}
              message={cohort ? `${cohort.title} has no groups yet` : "No groups yet"}
            />
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4 p-6">
            {groups.map((group) => (
              <GroupCard key={group.id} group={group} />
            ))}
          </div>
        )}
      </Card>
    </AdminShell>
  );
}
