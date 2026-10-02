/**
 * Confetti shower on the success screens (Figma node 12489:71208).
 *
 * `absolute` resolves against SplitPanelLayout's panel, which is `relative`
 * with nothing positioned in between, so this inherits the panel's width and
 * its `overflow-hidden` rather than restating them. That inherited clip is what
 * hides the layer above and below the panel. It sits at z-0 with the screen
 * content at z-10; a negative z-index would put it behind the panel's white
 * background.
 *
 * No `bg-cover`: the exports are 736x1024, the panel's own design size, and the
 * loop is timed off that height, so they must not scale with the viewport.
 *
 * Two exports. `confetti.webp` is the designer's composition, pieces in its top
 * 593px only — tiled as is, it would fall in waves. `confetti-loop.webp` is a
 * seamless tile baked from it: the composition multiplied with its own mirror
 * image shifted half a tile down and wrapped, so the pieces fill the height.
 * Re-bake it if the artwork changes. The tiled layer starts one tile above the
 * panel and falls one tile per cycle (`confetti-fall`).
 *
 * `motion-safe:` rather than an unconditional class, so the fall is an
 * enhancement over the static artwork instead of something a global rule has to
 * switch back off. Readers who prefer reduced motion keep the composition the
 * designer drew, untiled, at the top of the panel.
 */
export function Confetti() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-0 bg-[url(/images/confetti.webp)] bg-top bg-no-repeat select-none motion-safe:-top-(--confetti-tile) motion-safe:animate-confetti-fall motion-safe:bg-[url(/images/confetti-loop.webp)] motion-safe:bg-repeat-y"
    />
  );
}
