import { ListBulleted } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { agendaWithOffsets } from "@/lib/live-session-display";
import type { AgendaItemResponse } from "@builders-lms/api-types";

/**
 * "Agenda" — Figma 13728:166643: each item at its offset from the start, with
 * its length, and the total in the badge. Offsets and total are sums, so they
 * cannot disagree with the items (the comp's last "00:20" is one that did).
 */
export function AgendaCard({
  agenda,
  actions,
}: {
  agenda: AgendaItemResponse[];
  /** Beside the total — Review & Publish's edit pencil. */
  actions?: React.ReactNode;
}) {
  const { rows, total } = agendaWithOffsets(agenda);
  return (
    <Card className="flex flex-col gap-4 p-6">
      <CardHeader
        title="Agenda"
        actions={
          rows.length > 0 || actions ? (
            <>
              {rows.length > 0 && <Badge>{total} mins</Badge>}
              {actions}
            </>
          ) : undefined
        }
        divider
      />
      {rows.length === 0 ? (
        <EmptyState icon={ListBulleted} message="No agenda yet" />
      ) : (
        <ol className="flex flex-col gap-4">
          {rows.map((item) => (
            <li key={item.offset} className="flex items-center gap-4 text-sm">
              <span className="w-12 shrink-0 font-medium text-secondary-500">{item.offset}</span>
              <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-gray-300" />
              <span className="min-w-0 flex-1 text-gray-600">{item.title}</span>
              <span className="shrink-0 text-gray-400">{item.minutes} min</span>
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}
