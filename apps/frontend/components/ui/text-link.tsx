import Link from "next/link";
import { cn } from "@/lib/utils";

export interface TextLinkProps extends React.ComponentProps<typeof Link> {
  underline?: boolean;
}

/** Inline link in the brand secondary colour (#4964AD). */
export function TextLink({ underline = false, className, ...props }: TextLinkProps) {
  return (
    <Link
      className={cn(
        "font-medium text-secondary-500 hover:underline",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary-500",
        underline && "underline",
        className,
      )}
      {...props}
    />
  );
}
