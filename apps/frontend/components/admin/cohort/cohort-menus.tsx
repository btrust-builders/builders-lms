"use client";

import { useTransition } from "react";
import {
  exportCohortLearnersAction,
  removeCohortFacultyAction,
  removeCohortLearnersAction,
} from "@/app/actions/cohorts";
import { useSelection } from "@/components/admin/row-selection-context";
import { ChevronDown, DotsVertical, Download01, Trash01, UserEdit, UsersPlus } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { DropdownMenu, type MenuTriggerProps } from "@/components/ui/dropdown-menu";
import { downloadText } from "@/lib/download";
import type { FacultyPerson } from "@/lib/types/faculty";

/**
 * Every dropdown on the cohort detail screen, in one module — Figma
 * 12489:91769 (bulk) and 12489:91824 (faculty). The learner row kebab is the
 * shared `LearnerActionsMenu`; only these two are cohort-specific.
 *
 * Same contract as `pathway-menus.tsx`: one client module because the cards
 * that host these are server components, and each export is an item list plus
 * one `<DropdownMenu>` with no layout, no styling and no `className`.
 */

const kebab = (props: MenuTriggerProps) => (
  <Button variant="ghost" size="icon-sm" {...props}>
    <DotsVertical />
  </Button>
);

/**
 * Bulk actions on the cohort learners table — Figma 12489:91769.
 *
 * The same 280px panel as the pathway's bulk menu but a different item set:
 * Assign New and Reassign in place of Assign pathway and Change role. Both
 * need a value — a learner list, a target cohort — so both need a picker
 * dialog and both stay disabled, the same reasoning already recorded for the
 * pathway menu's first two items.
 *
 * Two dividers, per the design context: one before Export data and one before
 * Delete users. `destructive` already implies the second.
 */
export function CohortBulkActionsMenu({ cohortId }: { cohortId: string }) {
  const { selected, clear } = useSelection();
  const [pending, start] = useTransition();
  const count = selected.size;
  const none = count === 0;

  return (
    <DropdownMenu
      label="Bulk actions"
      width={280}
      items={[
        { key: "assign", label: "Assign New", icon: UsersPlus, disabled: true },
        { key: "reassign", label: "Reassign", icon: UserEdit, disabled: true },
        {
          key: "export",
          label: "Export data",
          icon: Download01,
          separatorBefore: true,
          disabled: none || pending,
          onSelect: () =>
            start(async () => {
              const csv = await exportCohortLearnersAction(cohortId, [...selected]);
              downloadText(csv, `cohort-${cohortId}-learners.csv`, "text/csv;charset=utf-8");
            }),
        },
        {
          key: "delete",
          label: "Delete users",
          icon: Trash01,
          destructive: true,
          disabled: none || pending,
          onSelect: () =>
            start(async () => {
              await removeCohortLearnersAction(cohortId, [...selected]);
              clear();
            }),
        },
      ]}
      renderTrigger={(props) => (
        <Button variant="secondary" size="sm" {...props}>
          {/* The count is ours, not the comp's: a bulk menu whose items are
              disabled for no visible reason is worse than one that says why. */}
          {count > 0 ? `Bulk actions (${count})` : "Bulk actions"}
          <ChevronDown className="size-5" />
        </Button>
      )}
    />
  );
}

/**
 * A faculty tile's kebab — Figma 12489:91824. Two items, no icons.
 *
 * Reassign needs a target picker, so it is disabled; Delete needs no value, so
 * it is live. The matching kebab on the pathway overview stays disabled for a
 * different reason — see the comment at its call site.
 */
export function CohortFacultyMenu({
  cohortId,
  person,
}: {
  cohortId: string;
  person: FacultyPerson;
}) {
  const [pending, start] = useTransition();
  return (
    <DropdownMenu
      label={`Actions for ${person.name}`}
      items={[
        { key: "reassign", label: "Reassign", disabled: true },
        {
          key: "delete",
          label: "Delete",
          destructive: true,
          disabled: pending,
          onSelect: () => start(() => removeCohortFacultyAction(cohortId, person.id)),
        },
      ]}
      width={144}
      renderTrigger={kebab}
    />
  );
}
