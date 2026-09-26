"use client";

import { Copy01, DotsVertical } from "@/components/icons";
import { DropdownMenu } from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";

/**
 * The learner row's kebab — Figma 12489:93205.
 *
 * Every one of the six items is disabled, and each for a reason the band
 * cannot resolve:
 *
 *  - "View profile" has no destination. There is no `/admin/users/[id]` route
 *    and no learner-detail frame anywhere on the board; session 4 disabled the
 *    same item on the same missing screen.
 *  - "GitHub Link" / "Discord Link" are copy affordances over a value that does
 *    not exist. `LearnerRow` does carry `githubHandle` and `discordHandle`, but
 *    they are fixture strings derived from the name, not real accounts, so
 *    copying one puts a fabricated handle on the admin's clipboard.
 *  - "Message" has no messaging surface, the same call the cohort and group
 *    "Send Message" items get.
 *  - "Resolve Flag" / "Flag Concern" describe a learner-flag state machine with
 *    no pill on the row, no value in the "All Statuses" filter, no confirmation
 *    and no connection to the At-Risk card's count. Both are shown
 *    unconditionally in the comp, so a learner could be resolved and flagged in
 *    the same menu. Raised with the designer.
 *
 * The icons are TRAILING, unlike every other menu in the admin, because they
 * are copy buttons on a value rather than glyphs for the item. `copy-05` in the
 * comp; the repo ships `Copy01` from the same family, so that is reused and the
 * substitution recorded (the `trash-04` -> `Trash01` precedent).
 */
export function LearnerRowMenu({ name }: { name: string }) {
  return (
    <DropdownMenu
      label={`Actions for ${name}`}
      width={186}
      align="end"
      items={[
        { key: "profile", label: "View profile", disabled: true },
        {
          key: "github",
          label: "GitHub Link",
          trailingIcon: Copy01,
          disabled: true,
          separatorBefore: true,
        },
        { key: "discord", label: "Discord Link", trailingIcon: Copy01, disabled: true },
        { key: "resolve", label: "Resolve Flag", disabled: true, separatorBefore: true },
        { key: "message", label: "Message", disabled: true },
        { key: "flag", label: "Flag Concern", destructive: true, disabled: true, separatorBefore: true },
      ]}
      renderTrigger={(props) => (
        <Button variant="ghost" size="icon-sm" {...props}>
          <DotsVertical className="size-5" />
        </Button>
      )}
    />
  );
}
