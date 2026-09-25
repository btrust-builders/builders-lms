import { AdminShell } from "@/components/admin/admin-shell";
import { CreateGroupButton } from "@/components/admin/group/create-group-dialog";
import { GroupCard } from "@/components/admin/group/group-card";
import { Folder, Stars02 } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Tabs, type TabItem } from "@/components/ui/tabs";
import { cohortRows, getCohort } from "@/lib/mock/cohorts";
import { groupCounts, groupRows } from "@/lib/mock/groups";
import { one, type SearchParams } from "@/lib/search-params";
import { requireAdmin } from "@/lib/session";

export const metadata = { title: "Groups" };

/**
 * Live Cohort Groups — Figma "Admin Dashboard > Groups" (12489:72409).
 *
 * A two-up grid of group cards, filtered by a cohort tab bar. The list is
 * fixtures (lib/mock/groups.ts).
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
  // The page guards itself — app/admin/layout.tsx is a backstop, not a gate.
  await requireAdmin();

  const query = await searchParams;
  // Narrowed twice: a value at all, then a cohort that actually exists. An
  // unrecognised slug falls back to All rather than selecting a tab that is
  // nowhere on the page.
  const requested = one(query, "cohort");
  const cohort = requested ? getCohort(requested) : null;

  const rows = groupRows(cohort?.id);
  const counts = groupCounts(rows);
  const cohortCount = cohort ? 1 : counts.cohorts;

  const tabs: TabItem[] = [
    { key: "", label: "All", href: "/admin/groups" },
    ...cohortRows().map((c) => ({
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
                {cohortCount} {cohortCount === 1 ? "cohort" : "cohorts"} • {counts.groups}{" "}
                {counts.groups === 1 ? "homegroup" : "homegroups"}
              </Badge>
            }
            actions={
              <>
                {/* Both Auto-generate modals are the next slice. */}
                <Button variant="secondary" size="sm" disabled>
                  <Stars02 className="size-5" />
                  Auto-generate
                </Button>
                <CreateGroupButton
                  size="sm"
                  cohortOptions={cohortRows().map((c) => ({ value: c.id, label: c.title }))}
                />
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

        {rows.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={Folder}
              message={cohort ? `${cohort.title} has no groups yet` : "No groups yet"}
            />
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4 p-6">
            {rows.map((group) => (
              <GroupCard key={group.id} group={group} />
            ))}
          </div>
        )}
      </Card>
    </AdminShell>
  );
}
