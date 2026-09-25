import { AdminShell } from "@/components/admin/admin-shell";
import { CohortCard } from "@/components/admin/cohort/cohort-card";
import { CreateCohortButton } from "@/components/admin/cohort/create-cohort-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { cohortCounts, cohortRows } from "@/lib/mock/cohorts";
import { pathways } from "@/lib/mock/pathways";
import { requireAdmin } from "@/lib/session";

export const metadata = { title: "Cohorts" };

/**
 * Cohorts — Figma "Admin Dashboard > Cohorts" (12489:72349).
 *
 * A two-up grid of cohort cards. The list is fixtures (lib/mock/cohorts.ts).
 *
 * Unlike the Pathways page next door there is deliberately NO search row and no
 * pagination: the comp draws neither. Both are one import away, so this note is
 * here to stop someone adding them for symmetry.
 *
 * "View History" lists archived cohorts, which nothing archives yet, so it is
 * drawn and disabled.
 */
export default async function AdminCohortsPage() {
  // The page guards itself — app/admin/layout.tsx is a backstop, not a gate.
  await requireAdmin();

  const rows = cohortRows();
  const counts = cohortCounts();
  // From the server, so a pathway created by the wizard can have a cohort.
  const pathwayOptions = pathways.map((p) => ({ value: p.slug, label: p.title }));

  return (
    <AdminShell
      pathname="/admin/cohorts"
      title="Cohorts"
      description="Manage live cohorts, capacity, dates, and faculty"
    >
      <Card>
        <div className="px-6 pt-6">
          <CardHeader
            title="Live Cohort"
            badge={
              <Badge>
                {counts.cohorts} cohorts • {counts.pathways} pathways
              </Badge>
            }
            actions={
              <>
                <Button variant="secondary" size="sm" disabled>
                  View History
                </Button>
                <CreateCohortButton size="sm" pathwayOptions={pathwayOptions} />
              </>
            }
            divider
          />
        </div>

        <div className="grid grid-cols-2 gap-4 p-6">
          {rows.map((cohort) => (
            <CohortCard key={cohort.id} cohort={cohort} />
          ))}
        </div>
      </Card>
    </AdminShell>
  );
}
