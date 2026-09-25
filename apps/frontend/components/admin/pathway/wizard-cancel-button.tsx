"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { resetDraft } from "@/lib/pathway-draft-store";

/**
 * Abandons the wizard: drops the draft and returns to the pathway index.
 *
 * Split out so `WizardFooter` — and through it `WizardShell` — can stay server
 * components, the same reason `CreatePathwayButton` is its own file.
 */
export function WizardCancelButton() {
  const router = useRouter();
  return (
    <Button
      variant="secondary"
      size="md"
      onClick={() => {
        resetDraft();
        router.push("/admin/pathways");
      }}
    >
      Cancel
    </Button>
  );
}
