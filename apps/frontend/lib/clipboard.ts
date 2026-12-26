/**
 * Put `text` on the clipboard — the learner row menu's GitHub and Discord
 * items, the Student profile's copy buttons and a session's Copy link. The
 * write is refused on an insecure origin or without permission; that is caught
 * here once rather than left as an unhandled rejection at every call site.
 * Resolves to whether it worked, for a caller that confirms the copy.
 * Client-only (`navigator`).
 */
export async function copyText(text: string): Promise<boolean> {
  if (!navigator.clipboard) return false;
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
