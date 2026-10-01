import { AdminShell } from "@/components/admin/admin-shell";
import { PathwayCard } from "@/components/admin/pathway-card";
import { CreatePathwayButton } from "@/components/admin/pathway/create-pathway-button";
import { SearchFilterRow } from "@/components/admin/search-filter-row";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { AlertTriangle } from "@/components/icons";
import { EmptyState } from "@/components/ui/empty-state";
import { listPathways } from "@/lib/api/pathways";
import { countPathways } from "@/lib/types/pathways";
import { requireAdmin } from "@/lib/session";

export const metadata = { title: "Pathways" };

/**
 * Academy Pathways — Figma "Admin Dashboard > Pathways" (12489:72289).
 *
 * A two-up grid of pathway cards, from `GET /pathways`. Search and Filter are
 * drawn as designed and disabled — there is no endpoint behind either. Create
 * pathway opens the wizard at /admin/pathways/new.
 *
 * The LIST is real; everything under /admin/pathways/[id] is still
 * lib/mock/pathways.ts.
 */
export default async function AdminPathwaysPage() {
  // Concurrent, not sequential: the two backend calls are independent and
  // awaiting them in turn put a whole extra round trip on TTFB. Correct
  // because `listPathways` carries its own `.catch` — without it a
  // non-admin's rejected fetch would race the redirect and `Promise.all`
  // could reject with an ApiError instead of NEXT_REDIRECT. That `.catch` is
  // load-bearing for the concurrency, not just for the error UI; do not
  // tidy it away.
  //
  // `serverFetch` has already logged any failure's status and path. The null
  // branch is deliberately neither a redirect nor an empty list: requireAdmin
  // proves the session is fine, so bouncing to /login would send the admin to
  // sign in and land them right back here — and "0 pathways" over an empty
  // grid is indistinguishable from a catalogue that really is empty.
  const [, pathways] = await Promise.all([
    requireAdmin(),
    listPathways().catch(() => null),
  ]);
  const counts = pathways && countPathways(pathways);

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
              // Omitted rather than zeroed when the fetch failed: "0 pathways"
              // is a claim about the catalogue, and we do not have one.
              counts && (
                <Badge>
                  {counts.pathways} pathways, {counts.engagementModes} engagement mode
                </Badge>
              )
            }
            actions={<CreatePathwayButton size="sm" />}
            divider
          />
          <SearchFilterRow id="pathway-search" label="Search pathways" />
        </div>

        <div className="grid grid-cols-2 gap-4 p-6">
          {pathways === null ? (
            <EmptyState
              icon={AlertTriangle}
              message="Could not load pathways. Refresh to try again."
              className="col-span-2"
            />
          ) : (
            pathways.map((pathway) => <PathwayCard key={pathway.id} pathway={pathway} />)
          )}
        </div>
      </Card>
    </AdminShell>
  );
}
