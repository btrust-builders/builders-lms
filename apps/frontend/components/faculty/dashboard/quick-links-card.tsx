import { FileQuestion02, PieChart02, Users01, type IconProps } from "@/components/icons";
import { Card, CardHeader } from "@/components/ui/card";
import { IconChip, type StatTone } from "@/components/ui/stat-card";
import { plural } from "@/lib/analytics-display";

interface QuickLink {
  title: string;
  caption: string;
  icon: React.ComponentType<IconProps>;
  tone: StatTone;
}

/**
 * "Quick Links" — Figma 13728:147507, three shortcut tiles in a row.
 *
 * Not the admin `QuickLinksCard`'s tile: the comps draw two different
 * components ("Metric item Btrust/Card 4" here — gray-100 border, 16px gap,
 * gray-400 caption — against admin's own tile), so sharing one would mean
 * overriding three of its classes from outside.
 *
 * All three are inert: none of their destinations exists yet. Two captions are
 * derived rather than copied — the comp's "1,700 learners • 7 staff" under
 * Review Submissions is the admin board's text, left over from the copy.
 */
export function QuickLinksCard({ pendingReviews, cohorts }: { pendingReviews: number; cohorts: number }) {
  const links: QuickLink[] = [
    {
      title: "Review Submissions",
      caption: `${pendingReviews} pending review`,
      icon: FileQuestion02,
      tone: "yellow",
    },
    { title: "Manage Students", caption: `Across ${plural(cohorts, "cohort")}`, icon: Users01, tone: "blue" },
    {
      title: "View Cohort Analytics",
      caption: "Cohort & completion reports",
      icon: PieChart02,
      tone: "primary",
    },
  ];

  return (
    <Card className="flex flex-col gap-4 p-6">
      <CardHeader title="Quick Links" divider />
      <div className="grid grid-cols-3 gap-4">
        {links.map(({ title, caption, icon, tone }) => (
          // StatCard's own card: the comp draws both from "Metric item Btrust".
          <Card key={title} aria-disabled="true" className="flex flex-col gap-4 border-gray-100 p-4">
            <IconChip icon={icon} tone={tone} />
            <span className="flex flex-col gap-1">
              <span className="text-sm font-medium text-gray-900">{title}</span>
              <span className="text-xs text-gray-400">{caption}</span>
            </span>
          </Card>
        ))}
      </div>
    </Card>
  );
}
