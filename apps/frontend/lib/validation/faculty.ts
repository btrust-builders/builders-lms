import { z } from "zod";
import { FLAG_NOTE_MAX_LENGTH } from "@/lib/validation/learner-options";

/**
 * Flag at-risk's form — the faculty Student profile (Figma 13728:182668). The
 * note is optional, as the comp's "Add optional notes for admin" says.
 *
 * Counted in characters (code points), as `flag_note` and the VARCHAR count
 * them — zod's `.max` and a textarea's `maxLength` count UTF-16 units, which
 * would refuse a 600-emoji note the API accepts.
 */
export const flagStudentSchema = z.object({
  note: z
    .string()
    .trim()
    .refine(
      (note) => [...note].length <= FLAG_NOTE_MAX_LENGTH,
      `Keep the note to at most ${FLAG_NOTE_MAX_LENGTH} characters.`,
    ),
});
