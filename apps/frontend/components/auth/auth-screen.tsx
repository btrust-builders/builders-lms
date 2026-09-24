import { BackLink } from "@/components/ui/back-link";
import { FormActions, FormError } from "@/components/ui/form-actions";
import { cn } from "@/lib/utils";

export interface AuthScreenProps {
  title: string;
  description?: React.ReactNode;
  /**
   * Figma uses Display xl on Login and the success screens, Display lg
   * everywhere else in the auth flow.
   */
  headingSize?: "lg" | "xl";
  error?: string | null;
  /** Omitted on screens whose action row is a lone button (e.g. admin activation). */
  backHref?: string;
  submitLabel: string;
  pending?: boolean;
  children: React.ReactNode;
}

/**
 * Frame shared by every non-wizard auth screen (Figma nodes 12489:70744,
 * 70818, 70910, 70998, 71132 and their admin twins): no stepper, and a text
 * "Back to login" link in place of the wizard's bordered Back button.
 */
export function AuthScreen({
  title,
  description,
  headingSize = "lg",
  error,
  backHref,
  submitLabel,
  pending,
  children,
}: AuthScreenProps) {
  return (
    <div className="flex flex-col gap-10">
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <h1
            className={cn(
              "font-display text-primary-700",
              headingSize === "xl" ? "text-display-xl" : "text-display-lg",
            )}
          >
            {title}
          </h1>
          {description && (
            <div className="max-w-[538px] text-base text-primary-500">{description}</div>
          )}
        </div>
        <FormError error={error} />
        <div className="flex flex-col gap-4">{children}</div>
      </div>
      <FormActions
        leading={backHref && <BackLink href={backHref} />}
        submitLabel={submitLabel}
        pending={pending}
      />
    </div>
  );
}
