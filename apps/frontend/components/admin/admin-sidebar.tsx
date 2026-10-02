import Link from "next/link";
import { Suspense } from "react";
import { logout } from "@/app/actions/auth";
import { Logo } from "@/components/brand/logo";
import {
  Announcement02,
  Award01,
  BarChartSquare02,
  BookClosed,
  BookOpen01,
  CoinsHand,
  Folder,
  HelpCircle,
  LogOut,
  PieChart02,
  PuzzlePiece01,
  Settings01,
  Users01,
  type IconProps,
} from "@/components/icons";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { listNotices } from "@/lib/api/notices";
import { cn } from "@/lib/utils";

/**
 * Admin sidebar — Figma "LMS Navigation" (component 11990:33010, instanced on
 * every admin frame as 12489:71504).
 *
 * 265px on a #171717 field. Items are 20px icons with a 14px label; the active
 * one fills Brand/Secondary/800. Three labelled groups, then a pinned footer of
 * Support / Settings / Logout above the signed-in account.
 *
 * Dashboard, Users, Pathways, Cohorts and Groups are real routes. The other
 * seven are rendered exactly as drawn but as plain spans — the design shows the
 * finished product, and linking them would only produce 404s. `NavItem` takes
 * an optional `href` precisely so adding a page later is a one-line change
 * here.
 */
interface NavEntry {
  label: string;
  icon: React.ComponentType<IconProps>;
  href?: string;
  /**
   * How `href` decides the active state. Sections default to `prefix` so they
   * stay lit on their own sub-routes; `exact` is for an href that is a prefix of
   * its siblings, which is only ever the section root.
   */
  match?: "exact" | "prefix";
  /** Drawn at the item's right edge. */
  badge?: React.ReactNode;
}

const UPCOMING = (
  <Badge tone="dark" className="shrink-0">
    Upcoming
  </Badge>
);

/**
 * The Notices & Events badge: notices posted in the last seven days, counted
 * by the backend. The comp draws 5 and never says of what; there is no
 * read/unread state to count unread by, and every notice ever posted only
 * grows. Raised with the designer.
 *
 * Its own async component inside a `<Suspense>`, so the count STREAMS in
 * after the page rather than holding it up: AdminShell renders below each
 * page's own fetches, and awaiting the count there made every admin page
 * wait one more round trip for one integer. On the notices page and the
 * dashboard `listNotices` is already cached, so it costs nothing. Omitted,
 * not zero, when the count could not be fetched.
 */
async function NoticeBadge() {
  const list = await listNotices().catch(() => null);
  return list ? (
    <Badge tone="gray" className="shrink-0">
      {list.recent}
    </Badge>
  ) : null;
}

const GROUPS: { heading: string; items: NavEntry[] }[] = [
    {
      heading: "CORE",
      items: [
        { label: "Dashboard", icon: BarChartSquare02, href: "/admin", match: "exact" },
        { label: "Users", icon: Users01, href: "/admin/users" },
        { label: "Pathways", icon: BookOpen01, href: "/admin/pathways" },
        { label: "Cohorts", icon: Award01, href: "/admin/cohorts" },
        { label: "Groups", icon: Folder, href: "/admin/groups" },
      ],
    },
    {
      heading: "ENGAGEMENT",
      items: [
        {
          label: "Notices & Events",
          icon: Announcement02,
          href: "/admin/notices",
          badge: (
            <Suspense fallback={null}>
              <NoticeBadge />
            </Suspense>
          ),
        },
        { label: "Community", icon: CoinsHand, badge: UPCOMING },
        { label: "Resources", icon: BookClosed, badge: UPCOMING },
      ],
    },
    {
      heading: "INSIGHTS & TOOLS",
      items: [
        { label: "Analytics", icon: PieChart02, href: "/admin/analytics" },
        { label: "Integrations", icon: PuzzlePiece01, href: "/admin/integrations" },
      ],
    },
];

const ITEM_BASE = "flex w-full items-center gap-2 rounded-md px-3 py-2 text-left";

/**
 * A section stays lit on its own sub-routes — `/admin/pathways/[id]` must keep
 * Pathways highlighted — so `prefix` is the default. Dashboard opts out, since
 * `/admin` prefixes every other route and would otherwise never go dark.
 */
function isActive(entry: NavEntry, pathname: string) {
  const { href, match = "prefix" } = entry;
  if (!href) return false;
  if (match === "exact") return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

function NavItem({ entry, active }: { entry: NavEntry; active: boolean }) {
  const { label, icon: Icon, href, badge } = entry;

  const body = (
    <>
      <span className="flex min-w-0 flex-1 items-center gap-3">
        <Icon />
        <span className="truncate text-sm">{label}</span>
      </span>
      {badge}
    </>
  );

  if (!href) {
    return (
      // Not a link and not focusable: there is no page to reach yet, so a tab
      // stop here would be a dead end for a keyboard user. Rendered at full
      // strength rather than dimmed, because the design draws these items as
      // ordinary nav entries and dimming them would invent a disabled state
      // that no frame specifies.
      <span className={cn(ITEM_BASE, "text-gray-100")} aria-disabled="true">
        {body}
      </span>
    );
  }

  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        ITEM_BASE,
        "transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white",
        active ? "bg-secondary-800 text-white" : "text-gray-100 hover:bg-white/5",
      )}
    >
      {body}
    </Link>
  );
}

export interface AdminSidebarProps {
  /** Pathname of the current page, for the active state. */
  pathname: string;
  user: { name: string; role: string };
}

export function AdminSidebar({ pathname, user }: AdminSidebarProps) {
  return (
    /* `overflow-y-auto` because AdminShell caps this at viewport height: on a
       short window the three groups, the footer links and the account block
       together exceed it, and Logout would otherwise be unreachable. */
    <nav
      aria-label="Admin"
      className="flex w-[265px] shrink-0 flex-col justify-between border-r border-primary-950 bg-primary-800 lg:overflow-y-auto"
    >
      <div className="flex flex-col gap-6 pt-8">
        <div className="px-4">
          <Logo tone="light" />
        </div>
        <div className="flex flex-col gap-6 px-4">
          {GROUPS.map((group) => (
            <div key={group.heading} className="flex flex-col gap-2">
              <h2 className="text-xs text-gray-300">{group.heading}</h2>
              {group.items.map((entry) => (
                <NavItem key={entry.label} entry={entry} active={isActive(entry, pathname)} />
              ))}
            </div>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-6 px-4 pb-8">
        <div className="flex flex-col gap-1">
          <NavItem entry={{ label: "Support", icon: HelpCircle }} active={false} />
          <NavItem entry={{ label: "Settings", icon: Settings01 }} active={false} />
          <form action={logout}>
            <button
              type="submit"
              className={cn(
                ITEM_BASE,
                "text-gray-100 transition-colors hover:bg-white/5",
                "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white",
              )}
            >
              <span className="flex min-w-0 flex-1 items-center gap-3">
                <LogOut />
                <span className="truncate text-sm">Logout</span>
              </span>
            </button>
          </form>
        </div>

        <div className="flex items-center gap-3 border-t border-gray-600 pt-6 pl-2">
          <Avatar name={user.name} />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-gray-100">{user.name}</p>
            <p className="truncate text-sm text-gray-300">{user.role}</p>
          </div>
        </div>
      </div>
    </nav>
  );
}
