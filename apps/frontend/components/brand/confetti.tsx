/**
 * Full-panel confetti backdrop on the success screens (Figma node 12489:71208,
 * a 736x1024 instance layered as the first child of the white panel).
 *
 * `absolute` resolves against SplitPanelLayout's panel, which is `relative`
 * with nothing positioned in between, so this inherits the panel's width and
 * its `overflow-hidden` rather than restating them. It sits at z-0 with the
 * screen content at z-10; a negative z-index would put it behind the panel's
 * white background.
 */
export function Confetti() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-0 bg-cover bg-top bg-no-repeat select-none"
      style={{ backgroundImage: "url(/images/confetti.webp)" }}
    />
  );
}
