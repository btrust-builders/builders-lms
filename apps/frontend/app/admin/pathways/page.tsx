import { AdminShell } from "@/components/admin/admin-shell";
import { PathwayCard } from "@/components/admin/pathway-card";
import { CreatePathwayButton } from "@/components/admin/pathway/create-pathway-button";
import { SearchFilterRow } from "@/components/admin/search-filter-row";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { pathwayCounts, pathways } from "@/lib/mock/pathways";
import { requireAdmin } from "@/lib/session";

export const metadata = { title: "Pathways" };

/**
 * Academy Pathways — Figma "Admin Dashboard > Pathways" (12489:72289).
 *
 * A two-up grid of pathway cards. The list is fixtures (lib/mock/pathways.ts).
 * Search and Filter are drawn as designed and disabled — there is no endpoint
 * behind either. Create pathway opens the wizard at /admin/pathways/new.
 */
export default async function AdminPathwaysPage() {
  await requireAdmin();

  const counts = pathwayCounts();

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
                {counts.pathways} pathways, {counts.engagementModes} engagement mode
              </Badge>
            }
            actions={<CreatePathwayButton size="sm" />}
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
