import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

/**
 * tailwind-merge has to be told about the theme namespaces we add in
 * `app/globals.css`, or it guesses — and it guesses wrong in a way that is
 * silent.
 *
 * `text-display-sm` is a `--text-*` token, so it belongs to the font-size
 * group. tailwind-merge does not know the name `display-sm`, so it filed it
 * under text-*colour* instead, which put it in the same conflict group as
 * `text-gray-900` and dropped whichever came first:
 *
 *     cn("font-display text-display-sm", "text-gray-900")  ->  loses the size
 *     cn("font-display text-primary-700", "text-display-xl") ->  loses the colour
 *
 * Both shapes were live. The second one meant every `AuthScreen` and
 * `SuccessScreen` heading had been rendering in the inherited body gray
 * (#2d2d2d) instead of `text-primary-700` (#1e1e1e) — close enough to survive
 * review, which is exactly why it needs a fix at this level rather than a
 * rule about how to call `cn`.
 *
 * Registering the namespace is the documented fix, and it is also the only one
 * that covers tokens nobody has added yet. `--font-*` and `--shadow-*` need no
 * entry: our shadow names are Tailwind's own, and font-family never shared a
 * group with font-weight.
 */
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      // --text-*
      text: ["display-xs", "display-sm", "display-md", "display-lg", "display-xl", "display-2xl"],
      // --animate-*
      animate: ["confetti-fall", "shimmer"],
    },
  },
});

/**
 * Merge Tailwind class names, letting later (caller-supplied) utilities win
 * over earlier (component default) ones in the same conflict group.
 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
