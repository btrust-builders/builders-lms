import { AlertTriangle, InfoCircle } from "@/components/icons";
import { cn } from "@/lib/utils";

const TONES = {
  /** Figma's cyan note — "Meeting duration is 60 mins". */
  info: { box: "border-accent-500/30 bg-accent-25 text-accent-700", Icon: InfoCircle, role: "status" },
  /** Figma's red note — "No participants selected". */
  error: { box: "border-red-300 bg-red-25 text-red-600", Icon: AlertTriangle, role: "alert" },
} as const;

/**
 * A one-line note inside a form — Schedule Live Session's duration, selection
 * and "No participants selected" banners (Figma 13728:174368, 177133, 177489).
 * `info` is announced politely; `error` interrupts, as a field error does.
 */
export function Callout({
  tone = "info",
  className,
  children,
}: {
  tone?: keyof typeof TONES;
  className?: string;
  children: React.ReactNode;
}) {
  const { box, Icon, role } = TONES[tone];
  return (
    <p
      role={role}
      className={cn("flex items-start gap-2 rounded-lg border px-3 py-2 text-sm", box, className)}
    >
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <span>{children}</span>
    </p>
  );
}
