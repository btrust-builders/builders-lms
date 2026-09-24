import { SplitPanelLayout } from "@/components/layout/split-panel-layout";

export default function OnboardingGroupLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <SplitPanelLayout>{children}</SplitPanelLayout>;
}
