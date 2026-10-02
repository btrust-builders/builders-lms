import Link from "next/link";
import { Award01, BookOpen01, PieChart02, UserPlus02, type IconProps } from "@/components/icons";
import { Card, CardHeader } from "@/components/ui/card";
import { plural } from "@/lib/analytics-display";
import type { CohortList } from "@/lib/api/cohorts";
import { TONES } from "@/components/ui/stat-card";
import { cn } from "@/lib/utils";

/**
 * "Quick Links" — Figma 12489:71738, a 2x2 grid of shortcut tiles.
 *
 * "Manage Users" and "Manage Cohort" have destinations; the other two point at
 * pages that do not exist yet, so they render as tiles rather than links for
 * the same reason the unbuilt sidebar items do.
 */
interface QuickLink {
  title: string;
  caption: string;
  icon: React.ComponentType<IconProps>;
  tone: "blue" | "teal";
  href?: string;
}

/**
 * `cohorts` is the page's `GET /cohorts` counts, or null when that fetch
 * failed — the caption then says nothing rather than "0 cohorts".
 */
function links(cohorts: CohortList["counts"] | null): QuickLink[] {
  return [
    {
      title: "Manage Users",
      caption: "1,700 learners • 7 staff",
      icon: UserPlus02,
      tone: "blue",
      href: "/admin/users",
    },
    {
      title: "Manage Cohort",
      caption: cohorts
        ? `${plural(cohorts.cohorts, "cohort")} • ${plural(cohorts.pathways, "pathway")}`
        : "—",
      icon: Award01,
      tone: "teal",
      href: "/admin/cohorts",
    },
    {
      title: "Edit Pathways",
      caption: "6 programs • 34 modules",
      icon: BookOpen01,
      tone: "blue",
    },
    {
      title: "View Analytics",
      caption: "Cohort & completion reports",
      icon: PieChart02,
      tone: "teal",
    },
  ];
}

function Tile({ link }: { link: QuickLink }) {
  const { title, caption, icon: Icon, tone } = link;
  const body = (
    <>
      <span className={cn("flex size-10 items-center justify-center rounded-full", TONES[tone])}>
        <Icon />
      </span>
      <span className="flex flex-col gap-1">
        <span className="text-sm font-medium text-gray-900">{title}</span>
        <span className="text-xs text-gray-500">{caption}</span>
      </span>
    </>
  );

  const shell = "flex flex-col gap-3 rounded-xl border border-gray-200 p-4";

  return link.href ? (
    <Link
      href={link.href}
      className={cn(
        shell,
        "transition-colors hover:bg-gray-50",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary-500",
      )}
    >
      {body}
    </Link>
  ) : (
    <div className={shell} aria-disabled="true">
      {body}
    </div>
  );
}

export function QuickLinksCard({ cohorts }: { cohorts: CohortList["counts"] | null }) {
  return (
    <Card className="flex flex-col gap-4 p-6">
      <CardHeader title="Quick Links" />
      <div className="grid grid-cols-2 gap-4">
        {links(cohorts).map((link) => (
          <Tile key={link.title} link={link} />
        ))}
      </div>
    </Card>
  );
}
