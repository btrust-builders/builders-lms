import { z } from "zod";
import { FLAG_NOTE_MAX_LENGTH } from "@/lib/validation/learner-options";

/**
 * Flag at-risk's form — the faculty Student profile (Figma 13728:182668). The
 * note is optional, as the comp's "Add optional notes for admin" says; the
 * backend re-checks the same limit.
 */
export const flagStudentSchema = z.object({
  note: z
    .string()
    .trim()
    .max(FLAG_NOTE_MAX_LENGTH, `Keep the note under ${FLAG_NOTE_MAX_LENGTH} characters.`),
});
