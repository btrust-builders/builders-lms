"use client";

import { createContext, useContext } from "react";
import { useRowSelection } from "@/components/admin/use-row-selection";

export type Selection = ReturnType<typeof useRowSelection>;

const RowSelectionContext = createContext<Selection | null>(null);

/**
 * Shares a table's checkbox selection with the controls above it.
 *
 * The Bulk actions button lives in the card header and the checkboxes live in
 * the table, and those are two different components: the header is rendered by
 * a server component while the table is the client leaf that owned the state,
 * so the button had no way to know what was ticked.
 *
 * The state moves up to a provider that brackets both, and the server page
 * keeps passing its header and table straight through as children.
 *
 * Used by the pathway Learners tab. `app/admin/users/page.tsx` has the same
 * shape and still owns its selection in `UsersTable` with a disabled Bulk
 * actions button — it needs its own bulk mutators before there is anything for
 * a provider to feed, so it has not been converted.
 */
export function RowSelectionProvider({
  ids,
  children,
}: {
  ids: readonly string[];
  children: React.ReactNode;
}) {
  const selection = useRowSelection(ids);
  return <RowSelectionContext.Provider value={selection}>{children}</RowSelectionContext.Provider>;
}

/**
 * Throws rather than returning null: every caller is inside the provider by
 * construction, and a silent no-op selection would look like "nothing is
 * ticked" instead of like a wiring mistake.
 */
export function useSelection(): Selection {
  const value = useContext(RowSelectionContext);
  if (!value) throw new Error("useSelection must be used inside a RowSelectionProvider");
  return value;
}
