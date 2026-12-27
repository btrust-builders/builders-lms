import { WizardCancelButton } from "@/components/admin/pathway/wizard-cancel-button";
import { WIZARD_BASE, WIZARD_STEPS, type WizardStepKey } from "@/components/admin/pathway/wizard-steps";
import { Badge } from "@/components/ui/badge";
import {
  WizardFooter as Footer,
  WizardShell as Shell,
} from "@/components/ui/wizard/wizard-shell";

export { WizardSection } from "@/components/ui/wizard/wizard-shell";

export interface WizardShellProps {
  current: WizardStepKey;
  allComplete?: boolean;
  /** The Cancel / Skip / Next row. */
  footer?: React.ReactNode;
  children: React.ReactNode;
}

/**
 * The frame every Create Pathway step shares — Figma 12489:81826. The shared
 * `components/ui/wizard` frame with this wizard's title and four steps.
 */
export function WizardShell({ current, allComplete, footer, children }: WizardShellProps) {
  return (
    <Shell
      title="Create Pathway"
      label="Create pathway progress"
      steps={WIZARD_STEPS}
      base={WIZARD_BASE}
      current={current}
      allComplete={allComplete}
      footer={footer}
    >
      {children}
    </Shell>
  );
}

/**
 * The step's action row: the forward buttons right-aligned, and — on every step
 * but the first — a Cancel that abandons the draft and returns to the index.
 */
export function WizardFooter({
  cancel = false,
  children,
}: {
  cancel?: boolean;
  children: React.ReactNode;
}) {
  return <Footer cancel={cancel ? <WizardCancelButton /> : undefined}>{children}</Footer>;
}

/**
 * The "W.01 · Week Title · 3 items" line, which the Curriculum, Lectures and
 * Review steps all draw identically. `count` is omitted on Curriculum, where
 * lectures have not been added yet.
 */
export function WeekSummary({
  label,
  title,
  count,
  titleClassName = "text-base",
}: {
  label: string;
  title: string;
  count?: number;
  titleClassName?: string;
}) {
  return (
    <>
      <Badge>{label}</Badge>
      <span className={`truncate font-semibold text-gray-900 ${titleClassName}`}>
        {title || "Week Title"}
      </span>
      {count !== undefined && (
        <Badge tone="gray">
          {count} {count === 1 ? "item" : "items"}
        </Badge>
      )}
    </>
  );
}
