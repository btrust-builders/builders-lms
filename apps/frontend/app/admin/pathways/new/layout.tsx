import { AdminShell } from "@/components/admin/admin-shell";

export const metadata = { title: "Create Pathway" };

/**
 * The wizard's chrome, hoisted out of the five step pages so the sidebar and
 * back link do not remount between steps.
 *
 * Note this layout does NOT guard the route — `requireAdmin()` in a layout is a
 * backstop, not a gate, because layouts do not re-render on client navigation.
 * Every step page calls it for itself, as `app/admin/layout.tsx` spells out.
 */
export default function CreatePathwayLayout({ children }: { children: React.ReactNode }) {
  return (
    <AdminShell
      pathname="/admin/pathways"
      back={{ href: "/admin/pathways", label: "Back to pathways" }}
    >
      {children}
    </AdminShell>
  );
}
