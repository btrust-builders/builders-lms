import { cn } from "@/lib/utils";

/** Per-variant placement and stroke; the art itself is shared. */
const VARIANTS = {
  // Hero, 13563:151480 / dark 13553:144877: #98A2B3 at 12%, #F9FAFB at 10%.
  hero: {
    root: "",
    band: "left-0 top-[78px]",
    stroke: "text-gray-400 opacity-12 dark:text-gray-50 dark:opacity-10",
  },
  // CTA, 13563:151937 / dark 13552:144572: white and #262626, fully opaque.
  cta: {
    root: "bottom-0",
    band: "left-px -top-[122px]",
    stroke: "text-white dark:text-primary-600",
  },
} as const;

/*
 * Figma's "Group 11" is 1439 x 935.19: four columns of 575.6px "Group 3"s (2/5
 * of the width) stepping by 287.8px (1/5), and a second row 359.59px down
 * turned 180 degrees. Drawn in that frame's own units, the band keeps the 1440
 * composition edge to edge at any desktop width instead of cropping at 1280 or
 * leaving bare margins at 1920.
 */
const GROUP = 575.6;
const SLOTS = [0, 359.59].flatMap((y) =>
  [0, 1, 2, 3].map((column) => ({ x: (column * GROUP) / 2, y, turned: y > 0 })),
);

/**
 * The concentric-ring line art behind the hero (Figma 13563:151480 "Group
 * 11") and the CTA band (13563:151937 "Group 3..10"). Desktop only: the 834
 * and 390 frames have none. The root clips its band, so it never adds width;
 * size it from the caller (`h-[904px]` for the hero).
 */
export function RingBackdrop({
  className,
  variant = "hero",
}: {
  className?: string;
  variant?: keyof typeof VARIANTS;
}) {
  const art = VARIANTS[variant];
  const id = `ring-${variant}`;

  return (
    <div
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute inset-x-0 top-0 hidden overflow-hidden xl:block",
        art.root,
        className,
      )}
    >
      <svg
        viewBox="0 0 1439 935.1875"
        className={cn("absolute aspect-[1439/935.1875] w-full", art.band)}
      >
        {/* "Group 3": three 1px circles tangent at the top. */}
        <defs>
          <g id={id} fill="none" stroke="currentColor">
            <circle cx="287.8" cy="107.925" r="107.425" />
            <circle cx="287.8" cy="179.875" r="179.375" />
            <circle cx="287.8" cy="287.8" r="287.3" />
          </g>
        </defs>
        {/* Opacity per group, not on the svg, so overlapping rings compound as in Figma. */}
        {SLOTS.map(({ x, y, turned }) => (
          <use
            key={`${x}-${y}`}
            href={`#${id}`}
            x={x}
            y={y}
            transform={turned ? `rotate(180 ${x + GROUP / 2} ${y + GROUP / 2})` : undefined}
            className={art.stroke}
          />
        ))}
      </svg>
    </div>
  );
}
