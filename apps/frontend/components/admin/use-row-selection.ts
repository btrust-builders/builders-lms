import { useCallback, useMemo, useState } from "react";

/**
 * Checkbox selection for a table, shared by the users directory and the pathway
 * learners table.
 *
 * Local state rather than a URL param: it is transient, and putting a page of
 * row ids in the query string would make the table's own links unshareable.
 *
 * KNOWN LIMITATION: the selection is not keyed to the page it was made on, so
 * paginating carries ids forward and `allSelected` compares the new page's
 * length against the old page's selection. Harmless while the bulk actions act
 * on ids rather than on "all", but it needs fixing before anything offers a
 * select-everything-across-pages affordance.
 */
export function useRowSelection(ids: readonly string[]) {
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());

  const allSelected = ids.length > 0 && selected.size === ids.length;

  // Memoised because this value is handed straight to a context provider: a
  // fresh object every render would re-render every row on every tick.
  const toggleAll = useCallback(
    () =>
      setSelected((prev) =>
        prev.size === ids.length && ids.length > 0 ? new Set() : new Set(ids),
      ),
    [ids],
  );

  const toggleOne = useCallback(
    (id: string) =>
      setSelected((prev) => {
        const next = new Set(prev);
        if (!next.delete(id)) next.add(id);
        return next;
      }),
    [],
  );

  const clear = useCallback(() => setSelected(new Set()), []);

  return useMemo(
    () => ({ selected, allSelected, toggleAll, toggleOne, clear }),
    [selected, allSelected, toggleAll, toggleOne, clear],
  );
}
