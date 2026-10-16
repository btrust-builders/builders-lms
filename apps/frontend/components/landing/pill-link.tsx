import Link from "next/link";
import { ArrowRight } from "@/components/icons";
import { cn } from "@/lib/utils";

/**
 * The landing page's call-to-action shape (Figma "button", 13741:1724): a
 * 56px pill with the label, then a 48px brand circle holding an arrow.
 *
 * Separate from `components/ui/button.tsx` on purpose — that is the app's
 * `rounded-lg` control; this is a marketing shape used only on `/`.
 *
 * - `solid`: black in light, white in dark — the hero's Apply now.
 * - `ink`: black in either theme, for a surface that stays light in dark mode
 *   (the Self-Paced panel) — `light`'s counterpart.
 * - `outline`: a gray ring that reads on white or near-black — Log In
 *   (gray-600 label, gray-300 in dark).
 * - `light`: white on a blue or navy surface, in either theme.
 * - `outline-light`: a light ring on a blue or navy surface.
 *
 * The two on-colour tones take a white focus ring: secondary-500 on navy is
 * about 2:1, under the 3:1 a focus indicator needs.
 */
type PillTone = "solid" | "ink" | "outline" | "light" | "outline-light";

const INK =
  "border-[0.5px] border-gray-400 bg-black text-gray-300 outline-secondary-500 hover:bg-primary-600";

const TONES: Record<PillTone, string> = {
  solid: `${INK} dark:bg-white dark:text-gray-900 dark:hover:bg-gray-100`,
  ink: INK,
  outline:
    "border-[1.5px] border-gray-400 text-gray-600 outline-secondary-500 hover:bg-gray-50 dark:text-gray-300 dark:hover:bg-white/5",
  light: "border-[0.5px] border-gray-400 bg-white text-gray-900 outline-white hover:bg-gray-100",
  "outline-light": "border-[1.5px] border-gray-400 text-gray-300 outline-white hover:bg-white/10",
};

export function PillLink({
  href,
  tone,
  children,
  className,
}: {
  href: string;
  tone: PillTone;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex h-14 shrink-0 items-center justify-between gap-2 rounded-full p-1 pl-5 text-base transition-colors",
        "focus-visible:outline-2 focus-visible:outline-offset-2",
        TONES[tone],
        className,
      )}
    >
      <span className="whitespace-nowrap">{children}</span>
      <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-secondary-500 text-gray-100">
        <ArrowRight className="size-5" />
      </span>
    </Link>
  );
}
