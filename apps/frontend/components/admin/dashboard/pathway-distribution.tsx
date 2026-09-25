import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { ProgressBar } from "@/components/ui/progress-bar";
import type { PathwayDistribution } from "@/lib/types/admin";

/**
 * "Students Distribution by Pathway" — Figma 12489:71652.
 *
 * DESIGN DEVIATION: the bars are driven by each pathway's own percentage. In
 * the Figma file the drawn widths do not match their labels — 58% is drawn at
 * 66% of the track, 12% at 40%, 3% at 22% — so they appear to have been sized
 * by hand. Copying those widths would draw a chart that contradicts the numbers
 * printed beside it, so the data wins and the geometry follows it.
 */
export function PathwayDistributionCard({ items }: { items: PathwayDistribution[] }) {
  return (
    <Card className="flex flex-col gap-4 p-6">
      <CardHeader title="Students Distribution by Pathway" divider />
      <div className="flex flex-col gap-8">
        {items.map((item) => (
          <div key={item.pathway} className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-4">
              <p className="text-base text-gray-600">{item.pathway}</p>
              <div className="flex shrink-0 items-center gap-2">
                <p className="text-sm text-gray-500">
                  {item.learners.toLocaleString("en-US")} Learners
                </p>
                <Badge>{item.percent}%</Badge>
              </div>
            </div>
            <ProgressBar value={item.percent} label={item.pathway} />
          </div>
        ))}
      </div>
    </Card>
  );
}
