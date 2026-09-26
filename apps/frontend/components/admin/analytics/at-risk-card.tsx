import { AlertTriangle, ArrowRight } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import type { RiskLearner } from "@/lib/types/analytics";

/**
 * "At-Risk Learners" — Figma 12489:92628.
 *
 * The badge count and the list come from ONE derivation (`atRiskLearners` in
 * lib/mock/analytics.ts, which reuses the same predicate `statsFor()` uses for
 * a cohort's `dropoutRisk`). The comp badges "7 Flagged" over five drawn rows;
 * reproducing the clip and hoping the printed number agrees is the failure
 * lesson 38 is about, so the list scrolls and the two cannot disagree.
 *
 * The comp's per-row "High" chip is unfinished — `bg red-50`, `px-4`, no
 * vertical padding and no radius, so it renders as a square block behind the
 * word, unlike every other pill on the board. Built as a real `Badge`.
 *
 * Every row is "High" and no other severity exists anywhere in the band, so
 * the scale has one value until the designer defines the rest.
 *
 * The row arrow is drawn and disabled: there is no `/admin/users/[id]` route
 * and no learner-detail frame anywhere on the board. Session 4 disabled
 * "View profile" for the same missing screen.
 */
export function AtRiskCard({ learners }: { learners: RiskLearner[] }) {
  return (
    <Card className="flex flex-col gap-6 px-6 py-8 shadow-xs">
      <CardHeader
        title={<span className="text-red-400">At-Risk Learners</span>}
        badge={
          learners.length > 0 ? (
            <Badge tone="red">{learners.length} Flagged</Badge>
          ) : null
        }
      />

      {learners.length === 0 ? (
        <EmptyState icon={AlertTriangle} message="No learners are at risk" />
      ) : (
        // A fixed viewport rather than a cap, so the badge above counts exactly
        // what this list contains — the `latest-notices.tsx` device.
        <ul className="flex max-h-[290px] flex-col overflow-y-auto pr-1">
          {learners.map((learner) => (
            <li
              key={learner.id}
              className="flex items-center gap-3 border-b border-gray-100 py-3 last:border-b-0"
            >
              <div className="flex min-w-0 flex-1 flex-col">
                <p className="truncate text-sm text-gray-600">{learner.name}</p>
                <p className="truncate text-base font-semibold text-gray-600">{learner.pathway}</p>
              </div>
              <span className="shrink-0 text-sm font-semibold text-red-400">{learner.score}%</span>
              <Badge tone="red" className="shrink-0 capitalize">
                {learner.severity}
              </Badge>
              <Button
                variant="ghost"
                size="icon-sm"
                disabled
                aria-label={`Open ${learner.name}'s profile`}
              >
                <ArrowRight className="size-5" />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
