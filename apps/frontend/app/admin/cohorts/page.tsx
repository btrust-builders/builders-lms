import { AdminShell } from "@/components/admin/admin-shell";
import { CohortCard } from "@/components/admin/cohort/cohort-card";
import { CreateCohortButton } from "@/components/admin/cohort/create-cohort-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { cohortCounts, cohortRows } from "@/lib/mock/cohorts";
import { listPathways } from "@/lib/api/pathways";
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
  // Concurrent, and `listPathways` carries its own `.catch`, for the reasons
  // /admin/pathways spells out.
  const [, catalogue] = await Promise.all([
    requireAdmin(),
    listPathways().catch(() => null),
  ]);

  const rows = cohortRows();
  const counts = cohortCounts();
  // The real catalogue, so a wizard-created pathway can have a cohort — and so
  // the dropdown cannot go stale against the table, which is exactly what the
  // fixture it replaced had done (6 entries against 8 rows).
  const pathwayOptions = (catalogue ?? []).map((p) => ({ value: p.slug, label: p.title }));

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
                {/*
                  Disabled when the catalogue did not load: every cohort needs
                  a pathway, and an empty dropdown would read as "there are no
                  pathways" rather than "we could not ask".
                */}
                <CreateCohortButton
                  size="sm"
                  pathwayOptions={pathwayOptions}
                  disabled={catalogue === null}
                />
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
