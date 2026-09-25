import type { IconProps } from "@/components/icons";
import { Button } from "@/components/ui/button";

export interface ModalShellProps {
  /** Id of the heading, matching the Dialog's `labelledBy`. */
  titleId: string;
  icon: React.ComponentType<IconProps>;
  title: string;
  /** Optional: Create Cohort draws no supporting line under its title. */
  description?: string;
  submitLabel: string;
  pending?: boolean;
  onCancel: () => void;
  children: React.ReactNode;
}

/**
 * The chrome both admin modals share — Figma 12489:72080 and 12489:92062 are
 * the same frame with different field stacks.
 *
 * The fields are the only difference between them.
 */
export function ModalShell({
  titleId,
  icon: Icon,
  title,
  description,
  submitLabel,
  pending = false,
  onCancel,
  children,
}: ModalShellProps) {
  return (
    <div className="flex w-[458px] max-w-full flex-col gap-8 rounded-xl bg-white p-6 shadow-xl">
      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-5">
          {/* Figma draws this as a 48px disc with an 8px ring; `border-8`
              reproduces the ring without a second element. */}
          <span className="flex size-12 items-center justify-center rounded-full border-8 border-secondary-25 bg-secondary-50 text-secondary-600">
            <Icon className="size-6" />
          </span>
          <div className="flex flex-col gap-2">
            <h2 id={titleId} className="text-xl font-semibold text-gray-900">
              {title}
            </h2>
            {description ? <p className="text-sm text-gray-600">{description}</p> : null}
          </div>
        </div>

        <hr className="border-gray-200" />
        <div className="flex flex-col gap-4">{children}</div>
        <hr className="border-gray-200" />
      </div>

      <div className="flex justify-end gap-3">
        <Button variant="secondary" size="md" onClick={onCancel} disabled={pending}>
          Cancel
        </Button>
        <Button type="submit" size="md" loading={pending}>
          {submitLabel}
        </Button>
      </div>
    </div>
  );
}
