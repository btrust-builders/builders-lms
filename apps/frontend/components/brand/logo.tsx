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
