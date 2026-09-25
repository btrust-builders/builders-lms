"use client";

import { Trash01 } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { DraftObjective } from "@/lib/pathway-draft-store";

export interface ObjectiveListProps {
  objectives: readonly DraftObjective[];
  onChange: (id: string, text: string) => void;
  onRemove: (id: string) => void;
}

/**
 * The repeatable Learning Objectives rows on step 1 — Figma 12489:81908.
 *
 * Rows key on a minted id rather than on the array index or the text. Index
 * keys make a removal re-use the wrong input; text keys collide the moment two
 * objectives read the same, and remount — losing the caret — on every
 * keystroke.
 *
 * The design gives row 1 no delete control at all rather than a disabled one,
 * which is also the honest affordance: there is always at least one objective.
 */
export function ObjectiveList({ objectives, onChange, onRemove }: ObjectiveListProps) {
  return (
    <ul className="flex flex-col gap-4">
      {objectives.map((objective, index) => (
        <li key={objective.id} className="flex items-start gap-2">
          <Input
            value={objective.text}
            onChange={(event) => onChange(objective.id, event.target.value)}
            aria-label={`Learning objective ${index + 1}`}
            placeholder={`Learning objective ${index + 1}`}
            containerClassName="min-w-0 flex-1"
          />
          {index > 0 && (
            <Button
              variant="danger"
              size="icon"
              onClick={() => onRemove(objective.id)}
              aria-label={`Remove learning objective ${index + 1}`}
              className="shrink-0"
            >
              <Trash01 />
            </Button>
          )}
        </li>
      ))}
    </ul>
  );
}
