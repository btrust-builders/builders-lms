/**
 * The teal-to-navy panel filling the right 704px of every onboarding screen
 * (Figma node 12489:70679).
 *
 * A plain background-image div rather than next/image: it is one static,
 * decorative, full-bleed raster, and next/image would pull the optimiser —
 * which needs `sharp` in the deliberately minimal `output: "standalone"`
 * runner stage — for no benefit. Pre-encoded to WebP instead: the artwork is a
 * smooth gradient, which compresses to 2.6 kB against the PNG's 204 kB, and a
 * committed file needs no runtime optimiser.
 *
 * It is also not a CSS gradient: the Figma node is a raster fill, so a
 * hand-written linear-gradient would not match.
 */
export function GradientPanel() {
  return (
    <div
      aria-hidden="true"
      className="hidden flex-1 bg-cover bg-center lg:block"
      style={{ backgroundImage: "url(/images/onboarding-panel.webp)" }}
    />
  );
}
