import { WIZARD_STEPS } from "@/components/admin/pathway/wizard-steps";
import { Card } from "@/components/ui/card";
import { Skeleton, SkeletonPage } from "@/components/ui/skeleton";

/**
 * The Create Pathway wizard (and its done page) while it loads — WizardShell's
 * frame. No AdminShell: `new/layout.tsx` already renders it around this.
 *
 * The frame is drawn here rather than by rendering `WizardShell`, because the
 * shell's rail lights the current step, and this file covers every step with
 * no `params` to say which — any choice would flash the wrong one.
 */
export default function NewPathwayLoading() {
  return (
    <SkeletonPage>
      <div className="flex flex-col gap-4">
        <h1 className="font-display text-display-xs text-gray-900">Create Pathway</h1>
        <Card className="flex border-gray-100">
          <div className="flex w-[235px] shrink-0 flex-col gap-6 border-r border-gray-200 px-6 py-8">
            {WIZARD_STEPS.map((step) => (
              <Skeleton key={step.key} className="h-5 w-36" />
            ))}
          </div>
          <div className="min-w-0 flex-1 py-8 pr-8 pl-10">
            <div className="flex w-[647px] max-w-full flex-col gap-6">
              {Array.from({ length: 4 }, (_, i) => (
                <div key={i} className="flex flex-col gap-2">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-11 w-full" />
                </div>
              ))}
            </div>
          </div>
        </Card>
      </div>
    </SkeletonPage>
  );
}
