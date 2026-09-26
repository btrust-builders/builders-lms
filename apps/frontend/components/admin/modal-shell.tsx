import { ModalPanel, type ModalWidth } from "@/components/admin/modal-panel";
import type { IconProps } from "@/components/icons";
import { Button, type ButtonVariant } from "@/components/ui/button";

export interface ModalShellProps {
  /** Id of the heading, matching the Dialog's `labelledBy`. */
  titleId: string;
  icon: React.ComponentType<IconProps>;
  title: string;
  /** Optional: Create Cohort draws no supporting line under its title. */
  description?: string;
  submitLabel: string;
  /**
   * `danger` for a destructive confirm. A near-black primary button labelled
   * "Delete" beside a white "Cancel" is a real misread risk.
   */
  submitVariant?: ButtonVariant;
  /** Forwarded to `ModalPanel`, which documents the two widths. */
  width?: ModalWidth;
  pending?: boolean;
  onCancel: () => void;
  /** Optional: a confirmation dialog has no fields, only a question. */
  children?: React.ReactNode;
}

/**
 * The chrome the admin's form modals share — a `ModalPanel` whose footer is
 * Cancel plus a submit.
 *
 * The panel itself lives in `./modal-panel` because the Event view modal needs
 * the same chrome with one Close button and no form at all.
 */
export function ModalShell({
  titleId,
  icon,
  title,
  description,
  submitLabel,
  submitVariant = "primary",
  width,
  pending = false,
  onCancel,
  children,
}: ModalShellProps) {
  return (
    <ModalPanel
      titleId={titleId}
      icon={icon}
      title={title}
      description={description}
      width={width}
      footer={
        <>
          <Button variant="secondary" size="md" onClick={onCancel} disabled={pending}>
            Cancel
          </Button>
          <Button type="submit" size="md" variant={submitVariant} loading={pending}>
            {submitLabel}
          </Button>
        </>
      }
    >
      {children}
    </ModalPanel>
  );
}
