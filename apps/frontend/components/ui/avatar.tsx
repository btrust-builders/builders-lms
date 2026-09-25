import { cn } from "@/lib/utils";

/**
 * Round user avatar — Figma "Avatar" (1109:488), 40px in the sidebar account
 * block and 40px in the users table.
 *
 * Initials are the default rather than the fallback-of-last-resort. The design
 * shows photographs, but a photo is data the product does not have: `users` has
 * no avatar column and nothing uploads one. Committing the designer's stock
 * portraits would dress mock rows up as real people, so initials stand in until
 * there is something real to show. `src` is here for when there is.
 */
export interface AvatarProps {
  name: string;
  src?: string | null;
  className?: string;
}

/** "Gloria Yususf" -> "GY"; a single name gives a single letter. */
function initialsOf(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  const first = parts[0][0];
  const last = parts.length > 1 ? parts[parts.length - 1][0] : "";
  return (first + last).toUpperCase();
}

export function Avatar({ name, src, className }: AvatarProps) {
  if (src) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt=""
        className={cn("size-10 shrink-0 rounded-full object-cover", className)}
      />
    );
  }
  return (
    <span
      // The name is always rendered as text next to the avatar on both screens,
      // so the initials are decorative and would only be read out twice.
      aria-hidden="true"
      className={cn(
        "flex size-10 shrink-0 items-center justify-center rounded-full",
        "bg-secondary-25 text-sm font-semibold text-secondary-500 select-none",
        className,
      )}
    >
      {initialsOf(name)}
    </span>
  );
}
