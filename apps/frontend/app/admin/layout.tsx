import { requireAdmin } from "@/lib/session";

/**
 * A backstop, NOT a guarantee — every admin page must call `requireAdmin()`
 * itself.
 *
 * Next.js is explicit that a layout cannot gate its children: layouts do not
 * re-render on client-side navigation (Partial Rendering), and a layout does
 * not control whether the rest of the route renders — segments are rendered by
 * the router and reach the RSC payload regardless. So this catches the initial
 * full-page load and nothing else.
 *
 * https://nextjs.org/docs/app/guides/authentication — "do the checks close to
 * your data source or the component that'll be conditionally rendered".
 */
export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireAdmin();
  return <>{children}</>;
}
