"use client";

import { Copy01 } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { copyText } from "@/lib/clipboard";

/**
 * A 16px copy glyph that puts `text` on the clipboard — the Student profile's
 * Socials rows (Figma 13728:182650), the same action the learner row menu's
 * GitHub and Discord items perform. `label` names what is copied, since the
 * glyph alone says nothing to a screen reader.
 */
export function CopyButton({ text, label }: { text: string; label: string }) {
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      aria-label={label}
      onClick={() => copyText(text)}
      className="size-6"
    >
      <Copy01 className="size-4" />
    </Button>
  );
}
