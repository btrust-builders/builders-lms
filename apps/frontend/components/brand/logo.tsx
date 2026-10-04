import { cn } from "@/lib/utils";

/**
 * Btrust Builders wordmark. 72x32 in the design (Figma node 12489:70681 on the
 * light panels, 11990:33015 in the admin sidebar).
 *
 * Served as a static file rather than inlined: the artwork is ~14 kB of path
 * data, so keeping it out of the JS bundle is free. The two tones are two
 * files rather than one recoloured file — the mark is multi-colour, so it
 * cannot be driven from `currentColor`.
 */
export function Logo({
  className,
  tone = "dark",
}: {
  className?: string;
  /** `light` is the reversed mark for the dark admin sidebar. */
  tone?: "dark" | "light";
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={
        tone === "light"
          ? "/brand/btrust-builders-logo-white.svg"
          : "/brand/btrust-builders-logo.svg"
      }
      alt="Btrust Builders"
      width={72}
      height={32}
      className={cn("h-8 w-18", className)}
    />
  );
}

/**
 * The wordmark's leading "B" alone, for the collapsed admin sidebar, where the
 * 72px wordmark does not fit the 80px rail. Not new artwork: the light
 * wordmark's three "B" paths (the letter and its two strokes), its `viewBox`
 * cut at x=25, just short of the next glyph. Light only — the rail is the one
 * place it appears.
 */
export function LogoMark({ className }: { className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/brand/btrust-builders-mark-white.svg"
      alt="Btrust Builders"
      width={25}
      height={32}
      className={cn("h-8 w-[25px]", className)}
    />
  );
}
