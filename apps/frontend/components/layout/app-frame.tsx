/**
 * The page frame of the signed-in app — the 265px sidebar beside a 1175px body
 * padded 32px, giving the 1111px content column every admin and faculty frame
 * is built on. AdminShell and FacultyShell each supply the sidebar and topbar
 * for their role; the geometry lives here once.
 *
 * The sidebar is pinned and only the right-hand panel scrolls. The row is given
 * a definite height so the panel, stretching to fill it, becomes the scroll
 * container; without that the document scrolls and the nav leaves with it, and
 * the frames are taller than 1024 so that happens immediately.
 *
 * The design specifies 1440x1024 and nothing else. Below `xl` the sidebar
 * collapses to an icon rail (see AppSidebar) rather than leaving or becoming
 * a drawer — our call, not the designer's: a drawer needs a trigger, a close
 * affordance and focus handling that no frame describes, and the rail needs
 * none of them.
 *
 * The panel-scroll pinning is `lg`-only: below it the document scrolls, since
 * an inner scroll is what mobile browsers handle worst against a collapsing URL
 * bar, so the rail holds still with `sticky` and a `dvh` height instead.
 *
 * The panel is `relative` because it is the scroll container. An absolutely
 * positioned descendant with no positioned ancestor — every `sr-only` label —
 * is laid out against the initial containing block, not the panel; `overflow`
 * does not clip it, and its position deep in the panel's content extends the
 * DOCUMENT, so the whole frame scrolled off into empty page (1909px on the
 * faculty Notices page, 1733px on the faculty dashboard).
 */
export function AppFrame({
  sidebar,
  topbar,
  children,
}: {
  sidebar: React.ReactNode;
  topbar: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen bg-gray-50 lg:h-screen lg:overflow-hidden">
      <div className="sticky top-0 flex h-dvh shrink-0 self-start lg:static lg:h-auto lg:self-auto">
        {sidebar}
      </div>
      <div className="relative min-w-0 flex-1 lg:overflow-y-auto">
        <div className="flex flex-col gap-8 p-8">
          {topbar}
          {children}
        </div>
      </div>
    </div>
  );
}
