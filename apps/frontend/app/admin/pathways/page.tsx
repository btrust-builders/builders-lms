import { AdminShell } from "@/components/admin/admin-shell";
import { PathwayCard } from "@/components/admin/pathway-card";
import { SearchFilterRow } from "@/components/admin/search-filter-row";
import { Plus } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { engagementModeCount, pathwayCount, pathways } from "@/lib/mock/pathways";
import { requireAdmin } from "@/lib/session";

export const metadata = { title: "Pathways" };

/**
 * Academy Pathways — Figma "Admin Dashboard > Pathways" (12489:72289).
 *
 * A two-up grid of pathway cards. The list is fixtures (lib/mock/pathways.ts);
 * search, Filter and Create pathway are drawn as designed and disabled, because
 * the Create wizard is a later slice and there is no endpoint behind the other
 * two.
 */
export default async function AdminPathwaysPage() {
  await requireAdmin();

  return (
    <AdminShell
      pathname="/admin/pathways"
      title="Academy Pathways"
      description="Create, edit, and publish learning pathways"
    >
      <Card>
        <div className="flex flex-col gap-4 px-6 pt-6">
          <CardHeader
            title="Pathways"
            badge={
              <Badge>
                {pathwayCount} pathways, {engagementModeCount} engagement mode
              </Badge>
            }
            actions={
              <Button size="sm" disabled>
                <Plus />
                Create pathway
              </Button>
            }
            divider
          />
          <SearchFilterRow id="pathway-search" label="Search pathways" />
        </div>

        <div className="grid grid-cols-2 gap-4 p-6">
          {pathways.map((pathway) => (
            <PathwayCard key={pathway.id} pathway={pathway} />
          ))}
        </div>
      </Card>
    </AdminShell>
  );
}
