import { AlertTriangle, ArrowRight } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import type { RiskLearner } from "@/lib/types/analytics";

/**
 * "At-Risk Learners" — Figma 12489:92628.
 *
 * Enrolments at risk or behind — `DROPOUT_RISK_STATUSES`, the predicate every
 * dropout figure counts. The badge is the server's total; the list is the
 * lowest-progress twenty of them, and scrolls. Both come from one response,
 * so they cannot drift (lesson 38).
 *
 * The comp's per-row "High" chip is unfinished — `bg red-50`, `px-4`, no
 * vertical padding and no radius, so it renders as a square block behind the
 * word, unlike every other pill on the board. Built as a real `Badge`.
 *
 * Every row is "High" and no other severity exists anywhere in the band, so
 * it is a constant label until the designer defines a scale.
 *
 * The row arrow is drawn and disabled on admin: there is no
 * `/admin/users/[id]` route and no learner-detail frame anywhere on the board.
 * Session 4 disabled "View profile" for the same missing screen. `hrefFor`
 * (the faculty Analytics page) makes it a link to the learner's profile — the
 * row's `id` is the enrolment id the profile route takes.
 */
export function AtRiskCard({
  learners,
  total,
  hrefFor,
}: {
  learners: RiskLearner[];
  total: number;
  hrefFor?: (id: string) => string;
}) {
  return (
    <Card className="flex flex-col gap-6 px-6 py-8 shadow-xs">
      <CardHeader
        title={<span className="text-red-400">At-Risk Learners</span>}
        badge={
          total > 0 ? (
            <Badge tone="red">{total} Flagged</Badge>
          ) : null
        }
      />

      {learners.length === 0 ? (
        <EmptyState icon={AlertTriangle} message="No learners are at risk" />
      ) : (
        <ul className="flex max-h-[290px] flex-col overflow-y-auto pr-1">
          {learners.map((learner) => (
            <li
              key={learner.id}
              className="flex items-center gap-3 border-b border-gray-100 py-3 last:border-b-0"
            >
              <div className="flex min-w-0 flex-1 flex-col">
                <p className="truncate text-sm text-gray-600">{learner.name}</p>
                <p className="truncate text-base font-semibold text-gray-600">{learner.pathwayTitle}</p>
              </div>
              <span className="shrink-0 text-sm font-semibold text-red-400">{learner.progress}%</span>
              <Badge tone="red" className="shrink-0">
                High
              </Badge>
              <ProfileArrow name={learner.name} href={hrefFor?.(learner.id)} />
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

/** The row's arrow: a link to the profile when there is one, else drawn disabled. */
function ProfileArrow({ name, href }: { name: string; href?: string }) {
  const arrow = {
    variant: "ghost",
    size: "icon-sm",
    "aria-label": `Open ${name}'s profile`,
    children: <ArrowRight className="size-5" />,
  } as const;
  return href ? <ButtonLink href={href} {...arrow} /> : <Button disabled {...arrow} />;
}
