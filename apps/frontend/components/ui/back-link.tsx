import Link from "next/link";
import { ArrowLeft } from "@/components/icons";
import { cn } from "@/lib/utils";

/**
 * The "← Back to login" control that sits where the wizard's bordered Back
 * button goes. Figma draws it as a 127x24 text link, not a button.
 */
export function BackLink({
  href,
  children = "Back to login",
  className,
}: {
  href: string;
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "inline-flex h-6 items-center gap-2 text-base font-medium text-gray-700",
        "hover:text-primary-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary-500",
        className,
      )}
    >
      <ArrowLeft className="size-5" />
      {children}
    </Link>
  );
}
