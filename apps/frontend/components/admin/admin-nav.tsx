import { Suspense } from "react";
import {
  Announcement02,
  Award01,
  BarChartSquare02,
  BookClosed,
  BookOpen01,
  CoinsHand,
  Folder,
  PieChart02,
  PuzzlePiece01,
  Users01,
} from "@/components/icons";
import { NavCount, UPCOMING, type NavGroup } from "@/components/layout/app-sidebar";
import { listNotices } from "@/lib/api/notices";

/**
 * The admin item list for `AppSidebar` — Figma "LMS Navigation" as instanced on
 * every admin frame (12489:71504).
 *
 * Dashboard, Users, Pathways, Cohorts, Groups, Notices & Events and Analytics
 * are real routes; the rest are drawn but inert (see AppSidebar).
 */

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
  return list ? <NavCount>{list.recent}</NavCount> : null;
}

export const ADMIN_NAV: NavGroup[] = [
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
