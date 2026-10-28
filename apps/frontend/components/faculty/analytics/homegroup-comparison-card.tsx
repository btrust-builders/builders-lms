import { MetricBarList } from "@/components/admin/analytics/metric-bar-list";
import { Folder } from "@/components/icons";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { groupLabeller } from "@/lib/group-display";
import type { GroupRow } from "@/lib/types/groups";

/**
 * "Homegroup Comparison" — Figma 13728:161258: one bar per homegroup, its
 * members' average progress, drawn by the admin Pathway Performance list.
 *
 * The comp's average-score pill is not drawn: no scores are recorded. Every
 * group of the cohort is listed even when one is filtered to — comparing
 * them is the card's point. Across cohorts each name carries its cohort.
 */
export function HomegroupComparisonCard({ groups }: { groups: readonly GroupRow[] }) {
  const label = groupLabeller(groups);
  return (
    <Card className="flex flex-col gap-6 p-6">
      <CardHeader title="Homegroup Comparison" description="Average progress" divider />
      {groups.length === 0 ? (
        <EmptyState icon={Folder} message="No homegroups yet" />
      ) : (
        <MetricBarList
          rows={groups.map((g) => ({ key: g.slug, label: label(g), percent: g.averageProgress }))}
        />
      )}
    </Card>
  );
}
