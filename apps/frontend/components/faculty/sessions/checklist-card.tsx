import { CheckCircle } from "@/components/icons";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import type { ChecklistItemResponse } from "@builders-lms/api-types";
import { cn } from "@/lib/utils";

/**
 * A session's checklist — "Before the next session" on the index (Figma
 * 13728:165669) and "After the session" on its details page (13728:166643).
 *
 * The boxes show what is done and are disabled: ticking one is not a write
 * yet. Native checkboxes, so their state is announced, not just drawn.
 */
export function ChecklistCard({
  title,
  items,
  emptyMessage,
  actions,
}: {
  title: string;
  items: ChecklistItemResponse[];
  emptyMessage: string;
  /** Review & Publish's edit pencil. */
  actions?: React.ReactNode;
}) {
  return (
    <Card className="flex flex-col gap-4 p-6">
      <CardHeader title={title} actions={actions} divider />
      {items.length === 0 ? (
        <EmptyState icon={CheckCircle} message={emptyMessage} />
      ) : (
        <ul className="flex flex-col">
          {items.map((item, i) => {
            const done = item.doneAt !== null;
            return (
              <li
                // By position: the list is in its stored order, and two items
                // may share a label.
                key={i}
                className="border-b border-gray-200 py-3 first:pt-0 last:border-b-0 last:pb-0"
              >
                <label className="flex items-center gap-3">
                  <input
                    type="checkbox"
                    checked={done}
                    disabled
                    readOnly
                    className="size-4 shrink-0 accent-gray-600"
                  />
                  <span className={cn("text-sm", done ? "text-gray-400" : "text-gray-700")}>
                    {item.label}
                  </span>
                </label>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
