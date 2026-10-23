import { CohortCard } from "@/components/admin/cohort/cohort-card";
import { SearchFilterRow } from "@/components/admin/search-filter-row";
import { FacultyShell } from "@/components/faculty/faculty-shell";
import { AlertTriangle, Award01, Calendar, Users01 } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterSelect } from "@/components/ui/filter-select";
import { StatCard } from "@/components/ui/stat-card";
import { plural } from "@/lib/analytics-display";
import { listMyCohorts } from "@/lib/api/faculty";
import { monthDayLabel, openSeats } from "@/lib/cohort-display";
import { one, type SearchParams } from "@/lib/search-params";
import { requireFaculty } from "@/lib/session";
import {
  asCohortStatusFilter,
  COHORT_STATUS_FILTER_OPTIONS,
} from "@/lib/validation/cohort-options";

export const metadata = { title: "Cohorts" };

/**
 * The faculty Cohorts index — Figma 13728:149043, from `GET /faculty/cohorts`:
 * the cohorts this faculty member teaches (Active assignments only).
 *
 * The three tiles are derived from that list, so they cannot disagree with
 * the grid under them. `?status=` filters the grid server-side over the list
 * already fetched — the tiles keep counting every cohort. The comp's Create
 * Cohort and View History are admin acts drawn on a faculty frame and are
 * left out; search is drawn disabled (no endpoint).
 */
export default async function FacultyCohortsPage({ searchParams }: { searchParams: SearchParams }) {
  const query = await searchParams;
  const status = asCohortStatusFilter(one(query, "status"));

  const [, list] = await Promise.all([requireFaculty(), listMyCohorts().catch(() => null)]);
  if (list === null) {
    return (
      <FacultyShell pathname="/dashboard/cohorts" title="Cohorts">
        <Card className="p-6">
          <EmptyState
            icon={AlertTriangle}
            message="Could not load your cohorts. Refresh to try again."
          />
        </Card>
      </FacultyShell>
    );
  }

  const { cohorts } = list;
  const live = cohorts.filter((c) => c.status === "live");
  const upcoming = cohorts
    .filter((c) => c.status === "upcoming")
    .sort((a, b) => a.startDate.localeCompare(b.startDate));
  const seats = cohorts.reduce((sum, c) => sum + c.capacityTotal, 0);
  const filled = cohorts.reduce((sum, c) => sum + c.enrolled, 0);
  const shown = status ? cohorts.filter((c) => c.status === status) : cohorts;

  return (
    <FacultyShell
      pathname="/dashboard/cohorts"
      title="Cohorts"
      description="Cohorts you are assigned to across live cohorts and self-paced tracks."
    >
      <div className="grid grid-cols-3 gap-4">
        <StatCard
          label="Active Cohorts"
          value={String(live.length)}
          caption={live.map((c) => c.pathwayTitle).join(", ") || "None running"}
          icon={Award01}
          tone="blue"
        />
        <StatCard
          label="Seats Filled"
          value={`${filled}/${seats}`}
          caption={`${plural(openSeats(seats, filled), "seat")} still open`}
          icon={Users01}
          tone="green"
        />
        <StatCard
          label="Upcoming Cohorts"
          value={String(upcoming.length)}
          caption={
            upcoming[0] ? `Next opens ${monthDayLabel(upcoming[0].startDate)}` : "None scheduled"
          }
          icon={Calendar}
          tone="yellow"
        />
      </div>

      <Card className="flex flex-col gap-4 p-6">
        <CardHeader
          title="My Cohorts"
          badge={
            <Badge>
              {plural(cohorts.length, "cohort")} • {plural(list.counts.pathways, "pathway")}
            </Badge>
          }
          divider
        />
        <form method="get" action="/dashboard/cohorts">
          <SearchFilterRow
            id="faculty-cohort-search"
            label="Search cohorts"
            placeholder="Search by weeks, or titles"
            actions={
              <FilterSelect
                name="status"
                label="Filter by status"
                options={COHORT_STATUS_FILTER_OPTIONS}
                value={status}
              />
            }
          />
        </form>

        <div className="grid grid-cols-2 gap-4">
          {shown.length === 0 ? (
            <EmptyState
              icon={Award01}
              message={
                status ? "No cohorts with this status." : "You are not assigned to any cohort yet."
              }
              className="col-span-2"
            />
          ) : (
            shown.map((cohort) => (
              <CohortCard
                key={cohort.id}
                cohort={cohort}
                href={`/dashboard/cohorts/${cohort.slug}`}
                readOnly
              />
            ))
          )}
        </div>
      </Card>
    </FacultyShell>
  );
}
