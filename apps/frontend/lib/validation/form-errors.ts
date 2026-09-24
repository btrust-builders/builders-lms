import { z } from "zod";
import type { ActionState } from "@/lib/types/action-state";

/** Read a FormData entry as a string, treating a missing key as empty. */
export const formText = (formData: FormData, key: string) =>
  String(formData.get(key) ?? "");

/** Turn a ZodError into the `fieldErrors` shape the forms render. */
export function fieldErrorsOf(error: z.ZodError) {
  return z.flattenError(error).fieldErrors as Record<string, string[] | undefined>;
}

/** Collapse a ZodError into the shared `{ error, fieldErrors }` summary shape. */
export function invalid(error: z.ZodError): ActionState {
  const fieldErrors = fieldErrorsOf(error);
  const first = Object.values(fieldErrors).flat().find(Boolean);
  return { error: first ?? "Please check the details you entered", fieldErrors };
}
