import { Confetti } from "@/components/brand/confetti";
import { ButtonLink } from "@/components/ui/button";

export interface SuccessScreenProps {
  title: string;
  description: string;
  cta: { label: string; href: string };
}

/**
 * Confetti success screen — Figma nodes 12489:71205 (registration complete) and
 * 12489:71183 (password reset "All Done!").
 */
export function SuccessScreen({ title, description, cta }: SuccessScreenProps) {
  return (
    <>
      <Confetti />
      <div className="relative z-10 flex flex-col gap-10">
        <div className="flex flex-col gap-2">
          <h1 className="font-display text-display-xl text-primary-700">{title}</h1>
          <p className="max-w-[546px] text-base text-primary-500">{description}</p>
        </div>
        <div>
          <ButtonLink href={cta.href} className="min-w-[211px]">
            {cta.label}
          </ButtonLink>
        </div>
      </div>
    </>
  );
}
