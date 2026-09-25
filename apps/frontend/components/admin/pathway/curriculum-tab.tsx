import { BookOpen01, DotsGrid, DotsVertical, Lock01, Plus } from "@/components/icons";
import { AccordionItem } from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import type { CurriculumWeek } from "@/lib/types/pathways";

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
 */
export function CurriculumTab({ weeks }: { weeks: CurriculumWeek[] }) {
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
                        {week.published ? (
                          <Badge tone="green">Published</Badge>
                        ) : (
                          <Badge tone="gray">
                            <Lock01 className="size-3" />
                            Locked
                          </Badge>
                        )}
                        {week.timing}
                      </span>
                    </span>
                  </>
                }
                actions={
                  <>
                    <Button variant="secondary" size="sm" disabled>
                      <Plus className="size-4" />
                      Add items
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      disabled
                      aria-label={`Actions for ${week.label}`}
                    >
                      <DotsVertical />
                    </Button>
                  </>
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
                      <Button variant="secondary" size="sm" disabled>
                        Add content
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        disabled
                        aria-label={`Actions for ${item.title}`}
                      >
                        <DotsVertical />
                      </Button>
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
