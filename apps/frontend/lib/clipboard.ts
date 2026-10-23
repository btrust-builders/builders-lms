/**
 * Put `text` on the clipboard — the learner row menu's GitHub and Discord
 * items and the Student profile's copy buttons. The write is refused on an
 * insecure origin or without permission; that is caught here once rather than
 * left as an unhandled rejection at every call site. Client-only (`navigator`).
 */
export function copyText(text: string) {
  void navigator.clipboard?.writeText(text).catch(() => undefined);
}
