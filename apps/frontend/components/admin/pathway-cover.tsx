import { cn } from "@/lib/utils";

export interface PathwayCoverProps {
  title: string;
  /** Uploaded artwork, when there is any. */
  coverUrl?: string | null;
  /** The cover's rendered CSS width, so the browser can pick the smaller file. */
  sizes?: string;
  className?: string;
}

/**
 * The committed covers are 640px wide and ship with a 320px sibling beside
 * them, named the same with a `-320` suffix. The index draws six of them at
 * 144px, where the 640px files are 112 kB of which 60 kB is wasted.
 *
 * Only our own covers follow that convention, so an uploaded URL gets no
 * srcset and is served as-is.
 */
const COVER_DIR = "/images/pathways/";

function coverSrcSet(coverUrl: string) {
  if (!coverUrl.startsWith(COVER_DIR) || !coverUrl.endsWith(".webp")) return undefined;
  return `${coverUrl.slice(0, -".webp".length)}-320.webp 320w, ${coverUrl} 640w`;
}

/** "Mastering Bitcoin" -> "MB"; a single word gives a single letter. */
function coverInitials(title: string) {
  const words = title.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  return words
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
}

/**
 * Pathway artwork — the cover on the index cards and the detail header
 * (Figma 12489:72341).
 *
 * The covers are the designer's, re-encoded to WebP and committed under
 * public/images/pathways, named after the pathway slug, so every pathway that
 * exists today has one. The initials fallback is for the pathway the Create
 * wizard will make before anything is uploaded: one tint, the same one
 * `components/ui/avatar.tsx` uses, rather than a colour hashed off the title —
 * a placeholder should not look like it carries meaning.
 */
export function PathwayCover({ title, coverUrl, sizes, className }: PathwayCoverProps) {
  if (coverUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={coverUrl}
        srcSet={coverSrcSet(coverUrl)}
        sizes={sizes}
        alt=""
        className={cn("shrink-0 rounded-lg object-cover", className)}
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex shrink-0 items-center justify-center rounded-lg select-none",
        "bg-secondary-25 font-display text-2xl font-semibold text-secondary-500",
        className,
      )}
    >
      {coverInitials(title)}
    </span>
  );
}
