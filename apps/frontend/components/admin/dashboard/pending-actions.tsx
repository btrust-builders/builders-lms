import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import type { PendingAction, PendingActionKind } from "@/lib/types/admin";

const KIND_TONE: Record<PendingActionKind, BadgeTone> = {
  Flagged: "red",
  Review: "blue",
  Applications: "gray",
};

/**
 * "Pending Actions" — Figma 12489:71506.
 *
 * The action buttons are inert. Each one resolves a flagged submission,
 * approves content or opens an application, and none of those endpoints or
 * screens exist; wiring them to nothing would be worse than leaving them
 * plainly unwired.
 */
export function PendingActionsCard({ items, count }: { items: PendingAction[]; count: number }) {
  return (
    <Card className="flex flex-col gap-4 p-6">
      <CardHeader
        title="Pending Actions"
        badge={
          <Badge tone="yellow" dot>
            {count} items
          </Badge>
        }
        divider
      />

      <ul className="flex flex-col">
        {items.map((item, i) => (
          <li
            key={item.id}
            className={
              // Hairline between rows only, matching the design's open list.
              i > 0 ? "border-t border-gray-200 pt-4" : undefined
            }
          >
            <div className="flex items-start justify-between gap-4 pb-4">
              <div className="flex min-w-0 flex-col gap-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-base text-gray-900">{item.title}</p>
                  <Badge tone={KIND_TONE[item.kind]}>{item.kind}</Badge>
                </div>
                <p className="text-xs text-gray-400">{item.meta}</p>
              </div>
              <div className="flex shrink-0 items-center gap-4">
                <span className="text-xs whitespace-nowrap text-gray-500">{item.age}</span>
                <Button variant="secondary" size="sm" disabled>
                  {item.actionLabel}
                </Button>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </Card>
  );
}
