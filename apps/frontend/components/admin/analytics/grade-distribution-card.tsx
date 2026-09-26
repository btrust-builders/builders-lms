import { Card, CardHeader } from "@/components/ui/card";
import { ProgressBar } from "@/components/ui/progress-bar";
import { plural } from "@/lib/analytics-display";
import type { GradeBucket } from "@/lib/types/analytics";
import { GRADE_BUCKET_TONES } from "@/lib/validation/analytics-options";

/**
 * "Grade Distribution Portfolio" — Figma 12489:92604, drawn identically on
 * Program Overview and Self-Paced.
 *
 * Two corrections to the drawing, both lesson 38:
 *
 *  - The comp prints "1 Learners" twice. Pluralised.
 *  - The comp's bars do not encode its counts: 1 of 9 is drawn at 22.44% and
 *    7 of 9 at 74.66%, so the two "1 Learners" bars are merely equal to each
 *    other rather than to their value. These are driven by the share.
 */
export function GradeDistributionCard({ buckets }: { buckets: GradeBucket[] }) {
  return (
    <Card className="flex flex-col gap-6 px-6 py-8 shadow-xs">
      <CardHeader title="Grade Distribution Portfolio" />
      <ul className="flex flex-col gap-6">
        {buckets.map((bucket) => (
          <li key={bucket.key} className="flex flex-col gap-2">
            <div className="flex items-baseline justify-between gap-3">
              <p className="min-w-0 text-sm text-gray-600">{bucket.label}</p>
              <p className="shrink-0 text-sm font-bold text-gray-600">
                {plural(bucket.learners, "Learner")}
              </p>
            </div>
            <ProgressBar
              value={bucket.percent}
              label={bucket.label}
              barClassName={GRADE_BUCKET_TONES[bucket.key]}
            />
          </li>
        ))}
      </ul>
    </Card>
  );
}
