import { Trash01 } from "@/components/icons";
import { Button } from "@/components/ui/button";

/**
 * The red trash button that ends an editable row — an agenda item, a
 * checklist item or a link in Schedule Live Session (Figma 13728:175811).
 * `label` names what goes, since the glyph says nothing to a screen reader.
 */
export function RemoveButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <Button variant="danger" size="icon" aria-label={label} onClick={onClick}>
      <Trash01 className="size-5" />
    </Button>
  );
}
