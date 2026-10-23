import Link from "next/link";
import { FileQuestion02, PieChart02, Users01, type IconProps } from "@/components/icons";
import { Card, CardHeader } from "@/components/ui/card";
import { IconChip, type StatTone } from "@/components/ui/stat-card";
import { plural } from "@/lib/analytics-display";
import { cn } from "@/lib/utils";

interface QuickLink {
  title: string;
  caption: string;
  icon: React.ComponentType<IconProps>;
  tone: StatTone;
  href?: string;
}

const TILE = "flex flex-col gap-4 rounded-xl border border-gray-100 bg-white p-4";

/**
 * "Quick Links" — Figma 13728:147507, three shortcut tiles in a row.
 *
 * Not the admin `QuickLinksCard`'s tile: the comps draw two different
 * components ("Metric item Btrust/Card 4" here — gray-100 border, 16px gap,
 * gray-400 caption — against admin's own tile), so sharing one would mean
 * overriding three of its classes from outside.
 *
 * Manage Students goes to My Students; the other two stay inert until their
 * destinations exist, as the unbuilt sidebar items do. Two captions are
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
    {
      title: "Manage Students",
      caption: `Across ${plural(cohorts, "cohort")}`,
      icon: Users01,
      tone: "blue",
      href: "/dashboard/students",
    },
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
        {links.map(({ title, caption, icon, tone, href }) => {
          // StatCard's card shape: the comp draws both from "Metric item Btrust".
          const body = (
            <>
              <IconChip icon={icon} tone={tone} />
              <span className="flex flex-col gap-1">
                <span className="text-sm font-medium text-gray-900">{title}</span>
                <span className="text-xs text-gray-400">{caption}</span>
              </span>
            </>
          );
          return href ? (
            <Link
              key={title}
              href={href}
              className={cn(
                TILE,
                "transition-colors hover:bg-gray-50",
                "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary-500",
              )}
            >
              {body}
            </Link>
          ) : (
            <div key={title} aria-disabled="true" className={TILE}>
              {body}
            </div>
          );
        })}
      </div>
    </Card>
  );
}
