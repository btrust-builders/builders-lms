import { z } from "zod";
import { AUDIENCE_LABELS } from "@/lib/validation/admin-options";

/**
 * Who a notice or an event goes to. Shared by `postNoticeSchema` and
 * `scheduleEventSchema` — one field, one rule, one message.
 *
 * The exclusivity refinement is the same invented rule `toggleAudience()`
 * enforces in the picker, stated where it actually holds. A server action is
 * its own POST entry point, so a rule that lives only in a click handler is
 * true for people who use the UI and false for everybody else — and the next
 * writer (an edit modal, an import, a seed script) would not inherit it.
 */
export const audienceSchema = z
  .array(z.enum(AUDIENCE_LABELS))
  .min(1, "Choose at least one audience")
  .refine((a) => !(a.includes("All users") && a.length > 1), {
    message: '"All users" already includes everyone — choose it alone',
  });
