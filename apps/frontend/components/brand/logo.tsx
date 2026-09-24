import { cn } from "@/lib/utils";

/**
 * Btrust Builders wordmark. 72x32 in the design (Figma node 12489:70681).
 *
 * Served as a static file rather than inlined: the artwork is ~14 kB of path
 * data with no colour variants, so keeping it out of the JS bundle is free.
 */
export function Logo({ className }: { className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/brand/btrust-builders-logo.svg"
      alt="Btrust Builders"
      width={72}
      height={32}
      className={cn("h-8 w-18", className)}
    />
  );
}
