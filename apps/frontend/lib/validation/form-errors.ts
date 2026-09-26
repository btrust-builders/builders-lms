import { z } from "zod";
import type { ActionState } from "@/lib/types/action-state";

/** Read a FormData entry as a string, treating a missing key as empty. */
export const formText = (formData: FormData, key: string) =>
  String(formData.get(key) ?? "");

/** Turn a ZodError into the `fieldErrors` shape the forms render. */
export function fieldErrorsOf(error: z.ZodError) {
  return z.flattenError(error).fieldErrors as Record<string, string[] | undefined>;
}

/**
 * One message, reported both at the top of the form and against a field.
 *
 * Nine call sites write this pair by hand across the cohorts, groups and
 * integrations actions, which is two writes of one string and two chances for
 * them to drift. Use it only for a field the admin can actually see and
 * change; a conflict on a hidden input should return `{ error }` alone.
 */
export const fieldError = (field: string, message: string): ActionState => ({
  error: message,
  fieldErrors: { [field]: [message] },
});

/** Collapse a ZodError into the shared `{ error, fieldErrors }` summary shape. */
export function invalid(error: z.ZodError): ActionState {
  const fieldErrors = fieldErrorsOf(error);
  const first = Object.values(fieldErrors).flat().find(Boolean);
  return { error: first ?? "Please check the details you entered", fieldErrors };
}
