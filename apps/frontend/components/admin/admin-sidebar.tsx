import Link from "next/link";
import { Suspense } from "react";
import { logout } from "@/app/actions/auth";
import { Logo, LogoMark } from "@/components/brand/logo";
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
 *
 * Below `xl` (1280px) it collapses to an 80px rail of icons — our call, not a
 * drawn state: the design is 1440 wide, and on a smaller laptop 265px of
 * sidebar squeezes the 1111px content column the frames are built on. Labels
 * and group headings go `sr-only` rather than away, so every item keeps its
 * accessible name; `title` gives sighted users the name on hover (a CSS
 * flyout would be clipped by the nav's `overflow-y-auto`).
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

// A label, so it has nothing to say in the rail.
const UPCOMING = (
  <Badge tone="dark" className="hidden shrink-0 xl:inline-flex">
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
    // In the rail, pinned to the icon's corner; inline beside the label at `xl`.
    <Badge tone="gray" className="absolute top-0 right-0.5 shrink-0 xl:static">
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

const ITEM_BASE = "relative flex w-full items-center gap-2 rounded-md px-3 py-2 text-left";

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

/**
 * Icon and label, centred icon-only in the rail. The label is wrapped rather
 * than given `truncate` directly: `not-sr-only` and `truncate` both set
 * overflow and white-space, and which wins would come down to CSS order.
 */
function ItemLabel({ icon: Icon, label }: { icon: NavEntry["icon"]; label: string }) {
  return (
    <span className="flex min-w-0 flex-1 items-center justify-center gap-3 xl:justify-start">
      <Icon />
      <span className="sr-only xl:not-sr-only xl:min-w-0">
        <span className="block truncate text-sm">{label}</span>
      </span>
    </span>
  );
}

function NavItem({ entry, active }: { entry: NavEntry; active: boolean }) {
  const { label, icon: Icon, href, badge } = entry;

  const body = (
    <>
      <ItemLabel icon={Icon} label={label} />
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
      <span className={cn(ITEM_BASE, "text-gray-100")} aria-disabled="true" title={label}>
        {body}
      </span>
    );
  }

  return (
    <Link
      href={href}
      title={label}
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
      className="flex w-20 shrink-0 flex-col justify-between overflow-y-auto border-r border-primary-950 bg-primary-800 xl:w-[265px]"
    >
      <div className="flex flex-col gap-6 pt-8">
        <div className="flex justify-center px-4 xl:justify-start">
          <Logo tone="light" className="hidden xl:block" />
          <LogoMark className="xl:hidden" />
        </div>
        <div className="flex flex-col gap-6 px-4">
          {GROUPS.map((group) => (
            <div key={group.heading} className="flex flex-col gap-2">
              <h2 className="sr-only text-xs text-gray-300 xl:not-sr-only">{group.heading}</h2>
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
              title="Logout"
              className={cn(
                ITEM_BASE,
                "text-gray-100 transition-colors hover:bg-white/5",
                "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white",
              )}
            >
              <ItemLabel icon={LogOut} label="Logout" />
            </button>
          </form>
        </div>

        <div
          className="flex items-center justify-center gap-3 border-t border-gray-600 pt-6 xl:justify-start xl:pl-2"
          title={user.name}
        >
          <Avatar name={user.name} />
          <div className="hidden min-w-0 xl:block">
            <p className="truncate text-sm font-semibold text-gray-100">{user.name}</p>
            <p className="truncate text-sm text-gray-300">{user.role}</p>
          </div>
        </div>
      </div>
    </nav>
  );
}
