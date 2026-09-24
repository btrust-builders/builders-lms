import { SplitPanelLayout } from "@/components/layout/split-panel-layout";

/**
 * Every auth screen — student and admin — shares the same split panel as the
 * onboarding wizard (Figma section 12489:70667).
 */
export default function AuthGroupLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <SplitPanelLayout>{children}</SplitPanelLayout>;
}
