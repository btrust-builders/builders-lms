import { Confetti } from "@/components/brand/confetti";
import { ButtonLink } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface SuccessCta {
  label: string;
  href: string;
}

export interface SuccessScreenProps {
  title: string;
  description: string;
  cta: SuccessCta;
  /** Drawn to the left of `cta`, as the pathway wizard's success screen has it. */
  secondaryCta?: SuccessCta;
  /**
   * "lg" is the auth screens' full 736px panel (Figma "Display xl"); "md" is
   * the admin card's 647px column (Figma "Display md"). A size rather than a
   * boolean, because a boolean will not survive a third one.
   */
  size?: "lg" | "md";
}

/**
 * Confetti success screen — Figma nodes 12489:71205 (registration complete) and
 * 12489:71183 (password reset "All Done!").
 */
export function SuccessScreen({
  title,
  description,
  cta,
  secondaryCta,
  size = "lg",
}: SuccessScreenProps) {
  return (
    <>
      <Confetti />
      <div className={cn("relative z-10 flex flex-col", size === "md" ? "gap-8" : "gap-10")}>
        <div className="flex flex-col gap-2">
          <h1
            className={cn(
              "font-display text-primary-700",
              size === "md" ? "text-display-md" : "text-display-xl",
            )}
          >
            {title}
          </h1>
          <p className="max-w-[546px] text-base text-primary-500">{description}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {secondaryCta ? (
            <ButtonLink href={secondaryCta.href} variant="brand">
              {secondaryCta.label}
            </ButtonLink>
          ) : null}
          <ButtonLink href={cta.href} className={secondaryCta ? undefined : "min-w-[211px]"}>
            {cta.label}
          </ButtonLink>
        </div>
      </div>
    </>
  );
}
