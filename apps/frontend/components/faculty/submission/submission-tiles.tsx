import { ClipboardCheck, ClockStopwatch, Inbox01, RefreshCw01 } from "@/components/icons";
import { StatCard } from "@/components/ui/stat-card";
import { plural } from "@/lib/analytics-display";
import {
  oldestWaitingCaption,
  TURNAROUND_TARGET_CAPTION,
  turnaroundLabel,
} from "@/lib/submission-display";
import type { SubmissionsOverview } from "@/lib/types/submissions";

/**
 * The Submissions tiles — Figma 13728:148191, from
 * `GET /faculty/submissions/overview`.
 *
 * Resubmissions says "Awaiting learner" where the comp says "2 overdue": a
 * resubmission has no deadline to be overdue against. "Accross" is spelled
 * properly. "This week" is the API's last 7 days.
 */
export function SubmissionTiles({ overview }: { overview: SubmissionsOverview }) {
  return (
    <div className="grid grid-cols-4 gap-4">
      <StatCard
        label="Pending Review"
        value={String(overview.pendingCount)}
        caption={oldestWaitingCaption(overview.oldestPendingAt)}
        icon={Inbox01}
        tone="blue"
      />
      <StatCard
        label="Reviewed this Week"
        value={String(overview.reviewedThisWeek)}
        caption={`Across ${plural(overview.reviewedAssignmentsThisWeek, "assignment")}`}
        icon={ClipboardCheck}
        tone="green"
      />
      <StatCard
        label="Resubmissions"
        value={String(overview.resubmitCount)}
        caption="Awaiting learner"
        icon={RefreshCw01}
        tone="blue"
      />
      <StatCard
        label="Average Turnaround"
        value={turnaroundLabel(overview.averageTurnaroundHours)}
        caption={TURNAROUND_TARGET_CAPTION}
        icon={ClockStopwatch}
        tone="teal"
      />
    </div>
  );
}
