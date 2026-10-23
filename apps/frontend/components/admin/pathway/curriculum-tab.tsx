import { BookOpen01, DotsGrid, Lock01, Plus } from "@/components/icons";
import {
  AddItemsMenu,
  ItemActionsMenu,
  WeekActionsMenu,
} from "@/components/admin/pathway/pathway-menus";
import { AccordionItem } from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import type { CurriculumWeek } from "@/lib/types/pathways";

/** A week's state: Published, or Locked until it is — here and on the faculty Curriculum Status. */
export function WeekStatusBadge({ published }: { published: boolean }) {
  return published ? (
    <Badge tone="green">Published</Badge>
  ) : (
    <Badge tone="gray">
      <Lock01 className="size-3" />
      Locked
    </Badge>
  );
}

/**
 * The Curriculum tab — Figma 12489:87994, with 12489:86503 as its empty state.
 *
 * Each week is a `<details>` (see components/ui/accordion.tsx). The first week
 * is open because the design draws it expanded.
 *
 * The grip on each item row is decorative HERE. Reordering itself is not the
 * obstacle — the Create Pathway wizard does it with `components/ui/drag-handle`
 * and no dependency — but this screen reads an existing pathway, and there is
 * no endpoint to persist a new order to. It renders as drawn and does nothing
 * until there is.
 *
 * `readOnly` is the faculty pathway's Curriculum tab: the same outline with no
 * week or item menus and no "Add content" — editing a curriculum is an admin
 * act.
 */
export function CurriculumTab({
  weeks,
  pathwayId,
  readOnly = false,
}: {
  weeks: CurriculumWeek[];
  pathwayId: string;
  readOnly?: boolean;
}) {
  return (
    <Card className="flex flex-col gap-4 p-6">
      <CardHeader
        title="Curriculum (Week-by-Week Outline)"
        actions={
          <Button variant="secondary" size="sm" disabled>
            <Plus className="size-4" />
            Add week
          </Button>
        }
      />

      {weeks.length === 0 ? (
        <EmptyState
          icon={BookOpen01}
          message="No curriculum weeks yet"
          action={
            <Button variant="secondary" size="sm" disabled>
              <Plus className="size-4" />
              Add week
            </Button>
          }
        />
      ) : (
        <ul className="flex flex-col gap-3">
          {weeks.map((week, index) => (
            <li key={week.id}>
              <AccordionItem
                defaultOpen={index === 0}
                summary={
                  <>
                    <span className="flex h-8 shrink-0 items-center rounded-md border border-gray-200 px-2 text-xs font-medium text-gray-600">
                      {week.label}
                    </span>
                    <span className="flex min-w-0 flex-col">
                      <span className="truncate text-sm font-medium text-gray-900">
                        {week.title}
                      </span>
                      <span className="flex items-center gap-2 text-xs text-gray-400">
                        {week.items.length} items
                        <WeekStatusBadge published={week.published} />
                        {week.timing}
                      </span>
                    </span>
                  </>
                }
                actions={
                  readOnly ? undefined : (
                    <>
                      <AddItemsMenu pathwayId={pathwayId} weekId={week.id} label={week.label} />
                      <WeekActionsMenu pathwayId={pathwayId} weekId={week.id} label={week.label} />
                    </>
                  )
                }
              >
                <ul className="flex flex-col">
                  {week.items.map((item) => (
                    <li
                      key={item.id}
                      className="flex items-center gap-3 border-b border-gray-200 px-4 py-3 last:border-0"
                    >
                      {/* Decorative: nothing here can save an order yet. */}
                      <DotsGrid aria-hidden="true" className="shrink-0 text-gray-300" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-gray-900">{item.title}</p>
                        <p className="truncate text-xs text-gray-400">{item.description}</p>
                      </div>
                      {readOnly ? null : (
                        <>
                          <ButtonLink
                            variant="secondary"
                            size="sm"
                            href={`/admin/pathways/${pathwayId}/content/${item.id}`}
                          >
                            Add content
                          </ButtonLink>
                          <ItemActionsMenu
                            pathwayId={pathwayId}
                            itemId={item.id}
                            title={item.title}
                          />
                        </>
                      )}
                    </li>
                  ))}
                </ul>
              </AccordionItem>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
