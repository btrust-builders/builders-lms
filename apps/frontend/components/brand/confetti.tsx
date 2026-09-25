/**
 * Confetti shower on the success screens (Figma node 12489:71208).
 *
 * `absolute` resolves against SplitPanelLayout's panel, which is `relative`
 * with nothing positioned in between, so this inherits the panel's width and
 * its `overflow-hidden` rather than restating them. That inherited clip is what
 * swallows the confetti on its way out. It sits at z-0 with the screen content
 * at z-10; a negative z-index would put it behind the panel's white background.
 *
 * No `bg-cover`: the export is already 736x1024, the panel's own design size,
 * so its natural size is the right size. Scaling it would make the pieces'
 * height depend on the viewport, and the fall is timed off that height — within
 * the crop the pieces occupy the top 593px, which is the distance the keyframe
 * lifts the layer to park them just above the panel.
 *
 * `motion-safe:` rather than an unconditional class, so the fall is an
 * enhancement over the static artwork instead of something a global rule has to
 * switch back off. Readers who prefer reduced motion keep the composition the
 * designer drew; everyone else ends on a cleared panel.
 */
export function Confetti() {
  return (
    <div
      aria-hidden="true"
      className="motion-safe:animate-confetti-fall pointer-events-none absolute inset-0 z-0 bg-top bg-no-repeat select-none"
      style={{ backgroundImage: "url(/images/confetti.webp)" }}
    />
  );
}
