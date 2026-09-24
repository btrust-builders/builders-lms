import { Logo } from "@/components/brand/logo";
import { GradientPanel } from "@/components/layout/gradient-panel";
import { SiteFooter } from "@/components/layout/site-footer";

interface SplitPanelLayoutProps {
  children: React.ReactNode;
}

/**
 * The split panel every onboarding and auth screen inherits: a 736px white panel on the
 * left and the 704px gradient on the right, at the 1440x1024 design size.
 *
 * The content column is vertically centred over the full panel height. That is
 * one rule, not a per-screen offset: on all 21 frames in the Figma file the
 * content frame satisfies `y + height / 2 === 512`.
 *
 * Below `lg` the gradient is dropped and the white panel goes full width. The
 * design only specifies 1440x1024, so that collapse is our choice, not the
 * designer's.
 */
export function SplitPanelLayout({ children }: SplitPanelLayoutProps) {
  return (
    <div className="flex min-h-screen bg-white">
      <div className="relative flex w-full flex-col overflow-hidden lg:w-[736px] lg:shrink-0">
        <Logo className="absolute left-6 top-16 z-10 lg:left-20" />
        <div className="flex flex-1 items-center px-6 py-24 lg:px-20">
          <div className="w-full max-w-[576px]">{children}</div>
        </div>
        <SiteFooter />
      </div>
      <GradientPanel />
    </div>
  );
}
