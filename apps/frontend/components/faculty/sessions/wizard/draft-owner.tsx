"use client";

import { createContext, useContext } from "react";

const Owner = createContext("");

/**
 * The signed-in faculty member, for the wizard's steps: a draft belongs to
 * the account that started it, not to the browser tab, so a draft left by
 * someone else on this tab is discarded unseen (`useStepGuard`). Set by the
 * wizard's layout, which knows the user on the server.
 */
export function SessionDraftOwner({ userId, children }: { userId: string; children: React.ReactNode }) {
  return <Owner.Provider value={userId}>{children}</Owner.Provider>;
}

export const useDraftOwner = () => useContext(Owner);
