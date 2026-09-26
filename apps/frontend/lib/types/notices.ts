import type { AudienceLabel, NoticeKind } from "@/lib/validation/admin-options";

/** Re-exported so callers need one import for the record and its kind. */
export type { NoticeKind };

/**
 * A broadcast to learners and faculty — Figma 12489:71705 (the dashboard card)
 * and 12489:72677 (the Notices & Events page's card).
 *
 * Moved out of `lib/types/admin.ts` when notices got their own page: they are
 * the third render site now, and they share nothing with the users directory
 * or the pending-actions list that module also serves.
 */
export interface Notice {
  id: string;
  kind: NoticeKind;
  /**
   * An ISO instant, not a display string.
   *
   * This was `age: string`, holding literals like "2 days ago" — which meant
   * `addNotice` wrote "just now" and it stayed "just now" for the life of the
   * process, and the three seeds ("2 days ago", "7 days ago", "2026-06-12")
   * had no orderable relation to each other at all. The label is derived by
   * `relativeAge()` in lib/admin-display.ts, on the server's clock.
   */
  createdAt: string;
  title: string;
  body: string;
  /** Who it was broadcast to. Rendered as chips on the Notices page. */
  audience: AudienceLabel[];
}
