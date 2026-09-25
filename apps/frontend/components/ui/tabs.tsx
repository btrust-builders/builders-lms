import Link from "next/link";
import { cn } from "@/lib/utils";

export interface TabItem {
  key: string;
  label: string;
  href: string;
  /** Rendered after the label — the learner counts on the mode switcher. */
  badge?: React.ReactNode;
}

/**
 * `underline` is the Overview / Curriculum / Learners row; `segmented` is the
 * Live Cohort / Self-paced switch that sits above it, drawn on a gray track.
 * Same navigation, two skins.
 */
export type TabsVariant = "underline" | "segmented";

const VARIANTS: Record<
  TabsVariant,
  { nav: string; list: string; link: string; current: string; idle: string }
> = {
  underline: {
    nav: "border-b border-gray-200",
    list: "gap-4",
    link: "-mb-px border-b-2 px-1 pb-3",
    current: "border-secondary-500 text-secondary-500",
    idle: "border-transparent text-gray-500 hover:text-gray-700",
  },
  segmented: {
    nav: "rounded-lg bg-gray-50 p-1.5",
    list: "gap-2",
    link: "rounded-md px-3 py-2",
    current: "bg-white text-gray-900 shadow-xs",
    idle: "text-gray-500 hover:text-gray-700",
  },
};

export interface TabsProps {
  items: readonly TabItem[];
  active: string;
  variant?: TabsVariant;
  "aria-label": string;
  className?: string;
}

/**
 * Tabs for the pathway detail page (Figma 12489:80605).
 *
 * Links rather than buttons, driven by a query param, so every tab is a real URL
 * that can be shared and restored, the page stays a server component, and it
 * works before JS. That also means `aria-current="page"` rather than
 * `role="tab"` — these are navigations, and announcing a tablist would promise
 * in-page switching that is not what happens.
 */
export function Tabs({ items, active, variant = "underline", className, ...props }: TabsProps) {
  const style = VARIANTS[variant];
  return (
    <nav aria-label={props["aria-label"]} className={cn(style.nav, className)}>
      <ul className={cn("flex", style.list)}>
        {items.map((item) => {
          const current = item.key === active;
          return (
            <li key={item.key}>
              <Link
                href={item.href}
                aria-current={current ? "page" : undefined}
                className={cn(
                  "flex items-center gap-2 text-sm font-medium",
                  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary-500",
                  style.link,
                  current ? style.current : style.idle,
                )}
              >
                {item.label}
                {item.badge}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
