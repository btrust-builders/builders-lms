"use client";

import { useRouter } from "next/navigation";
import { Plus } from "@/components/icons";
import { Button, type ButtonProps } from "@/components/ui/button";
import { resetDraft } from "@/lib/pathway-draft-store";
import { stepHref } from "@/components/admin/pathway/wizard-steps";

/**
 * Opens the Create Pathway wizard on a clean draft.
 *
 * Exported as the button rather than having the index page link straight to
 * `/new/details`, for two reasons. The page stays a server component, as with
 * `PostNoticeButton` and `InviteUsersButton`. And the reset belongs to the
 * *entry*, not to the first step: a `ResetDraftOnMount` on `/new/details` —
 * which is how the onboarding flow does it, because `/onboarding` is a separate
 * welcome screen — would wipe the draft every time someone pressed Back from
 * Curriculum.
 */
export function CreatePathwayButton(props: Omit<ButtonProps, "children" | "onClick">) {
  const router = useRouter();
  return (
    <Button
      {...props}
      onClick={() => {
        resetDraft();
        router.push(stepHref("details"));
      }}
    >
      <Plus />
      Create pathway
    </Button>
  );
}
