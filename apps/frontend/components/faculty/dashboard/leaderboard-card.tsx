import { Trophy01 } from "@/components/icons";
import { Avatar } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import type { LeaderboardEntry } from "@/lib/types/faculty-dashboard";

/** Gold, silver, bronze — Yellow/500, Gray/400, Yellow/700 in the comp. */
const MEDAL = ["text-yellow-500", "text-gray-400", "text-yellow-700"];

/**
 * "Leaderboard" — Figma 13728:147789: the top three learners by score.
 *
 * An ordered list, because rank is the point; the trophy's colour carries the
 * place visually and the list order carries it to a screen reader. View is
 * drawn and disabled — no full leaderboard screen exists.
 */
export function LeaderboardCard({ entries }: { entries: LeaderboardEntry[] }) {
  return (
    <Card className="flex flex-col gap-4 p-6">
      <CardHeader
        title="Leaderboard"
        actions={
          <Button variant="link" size="inline" disabled>
            View
          </Button>
        }
        divider
      />
      <ol className="flex flex-col gap-2">
        {entries.slice(0, MEDAL.length).map((entry, i) => (
          <li key={entry.id} className="flex items-center gap-2 py-2">
            <Trophy01 className={MEDAL[i]} />
            <Avatar name={entry.name} className="size-8 text-xs" />
            <span className="min-w-0 flex-1 truncate text-base font-medium text-gray-500">
              {entry.name}
            </span>
            <span className="text-base font-medium text-gray-900">{entry.score}%</span>
          </li>
        ))}
      </ol>
    </Card>
  );
}
