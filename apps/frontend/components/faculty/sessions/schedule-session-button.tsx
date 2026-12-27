"use client";

import { useRouter } from "next/navigation";
import { CalendarPlus02 } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { SESSION_WIZARD_BASE } from "@/components/faculty/sessions/wizard/wizard-steps";
import { resetDraft, type DraftCohort } from "@/lib/session-draft-store";

/**
 * Schedule session — the Upcoming Sessions card's action (Figma 13728:165091,
 * 13728:171516). Starts a fresh Schedule Live Session run: the draft is reset
 * here, at the entry, never on the Details step (Back from Participants must
 * keep it). Pressed on a cohort's tab, the run starts with that cohort chosen.
 */
export function ScheduleSessionButton({ cohort }: { cohort?: DraftCohort }) {
  const router = useRouter();
  return (
    <Button
      size="sm"
      onClick={() => {
        resetDraft(cohort);
        router.push(`${SESSION_WIZARD_BASE}/details`);
      }}
    >
      <CalendarPlus02 className="size-5" />
      Schedule session
    </Button>
  );
}
