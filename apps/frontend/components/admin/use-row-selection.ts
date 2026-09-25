import { useState } from "react";

/**
 * Checkbox selection for a table, shared by the users directory and the pathway
 * learners table.
 *
 * Local state rather than a URL param: it is transient, and putting a page of
 * row ids in the query string would make the table's own links unshareable.
 */
export function useRowSelection(ids: readonly string[]) {
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());

  const allSelected = ids.length > 0 && selected.size === ids.length;

  const toggleAll = () => setSelected(allSelected ? new Set() : new Set(ids));

  const toggleOne = (id: string) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  return { selected, allSelected, toggleAll, toggleOne };
}
