import { Suspense } from "react";
import {
  Announcement02,
  Award01,
  BarChartSquare02,
  BookClosed,
  BookOpen01,
  CoinsHand,
  FileAttachment02,
  Folder,
  MessageTextSquare02,
  PieChart02,
  Users01,
  VideoRecorder,
} from "@/components/icons";
import { NavCount, UPCOMING, type NavGroup } from "@/components/layout/app-sidebar";
import { listNotices } from "@/lib/api/notices";

/**
 * The faculty item list for `AppSidebar` — Figma "LMS Navigation" as instanced
 * on the faculty frames (13728:147420, variant Faculty).
 *
 * Dashboard, Cohorts, My Students, Submissions, Pathways, Groups, Notices &
 * Events and Analytics are real routes; the other faculty sections are drawn
 * but inert until their pages exist (see AppSidebar).
 */

/**
 * Admin's NoticeBadge with the faculty reader: streamed, omitted rather than 0,
 * and reading only the notice list — this sidebar is on every faculty page.
 */
async function NoticeBadge() {
  const list = await listNotices("faculty").catch(() => null);
  return list ? <NavCount>{list.recent}</NavCount> : null;
}

export const FACULTY_NAV: NavGroup[] = [
  {
    heading: "CORE",
    items: [
      { label: "Dashboard", icon: BarChartSquare02, href: "/dashboard", match: "exact" },
      { label: "Cohorts", icon: Award01, href: "/dashboard/cohorts" },
      { label: "My Students", icon: Users01, href: "/dashboard/students" },
      { label: "Submissions", icon: FileAttachment02, href: "/dashboard/submissions" },
      { label: "Live Sessions", icon: VideoRecorder, href: "/dashboard/sessions" },
      { label: "Pathways", icon: BookOpen01, href: "/dashboard/pathways" },
      { label: "Groups", icon: Folder, href: "/dashboard/groups" },
      { label: "Messages", icon: MessageTextSquare02 },
    ],
  },
  {
    heading: "ENGAGEMENT",
    items: [
      {
        label: "Notices & Events",
        icon: Announcement02,
        href: "/dashboard/notices",
        badge: (
          <Suspense fallback={null}>
            <NoticeBadge />
          </Suspense>
        ),
      },
      { label: "Analytics", icon: PieChart02, href: "/dashboard/analytics" },
      { label: "Community", icon: CoinsHand, badge: UPCOMING },
      { label: "Resources", icon: BookClosed, badge: UPCOMING },
    ],
  },
];
