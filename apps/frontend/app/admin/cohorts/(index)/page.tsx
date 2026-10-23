import { AdminShell } from "@/components/admin/admin-shell";
import { CohortCard } from "@/components/admin/cohort/cohort-card";
import { CreateCohortButton } from "@/components/admin/cohort/create-cohort-dialog";
import { AlertTriangle, UsersCheck } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { plural } from "@/lib/analytics-display";
import { listCohorts, listFacultyOptions } from "@/lib/api/cohorts";
import { listPathways } from "@/lib/api/pathways";
import { requireAdmin } from "@/lib/session";

export const metadata = { title: "Cohorts" };

/**
 * Cohorts — Figma "Admin Dashboard > Cohorts" (12489:72349), from
 * `GET /cohorts`.
 *
 * A two-up grid of cohort cards. Deliberately NO search row and no
 * pagination: the comp draws neither.
 *
 * "View History" lists archived cohorts, which nothing archives yet, so it is
 * drawn and disabled.
 */
export default async function AdminCohortsPage() {
  // Concurrent, each with its own `.catch` — load-bearing for the
  // concurrency, for the reasons /admin/pathways spells out.
  const [, list, catalogue, faculty] = await Promise.all([
    requireAdmin(),
    listCohorts().catch(() => null),
    listPathways().catch(() => null),
    listFacultyOptions().catch(() => null),
  ]);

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
              // Omitted, not zeroed, when the fetch failed: "0 cohorts" is a
              // claim, and a failed fetch is not one.
              list && (
                <Badge>
                  {plural(list.counts.cohorts, "cohort")} •{" "}
                  {plural(list.counts.pathways, "pathway")}
                </Badge>
              )
            }
            actions={
              <>
                <Button variant="secondary" size="sm" disabled>
                  View History
                </Button>
                {/*
                  Disabled when either list it needs did not load: every
                  cohort needs a pathway, and an empty picker would read as
                  "there are none" rather than "we could not ask".
                */}
                <CreateCohortButton
                  size="sm"
                  pathwayOptions={pathwayOptions}
                  facultyOptions={faculty ?? []}
                  disabled={catalogue === null || faculty === null}
                />
              </>
            }
            divider
          />
        </div>

        <div className="grid grid-cols-2 gap-4 p-6">
          {list === null ? (
            <EmptyState
              icon={AlertTriangle}
              message="Could not load cohorts. Refresh to try again."
              className="col-span-2"
            />
          ) : list.cohorts.length === 0 ? (
            <EmptyState icon={UsersCheck} message="No cohorts yet." className="col-span-2" />
          ) : (
            list.cohorts.map((cohort) => (
              <CohortCard key={cohort.id} cohort={cohort} href={`/admin/cohorts/${cohort.slug}`} />
            ))
          )}
        </div>
      </Card>
    </AdminShell>
  );
}
