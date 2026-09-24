/**
 * Shared return type for server actions.
 *
 * `error` is the single summary string every auth page renders as a banner;
 * `fieldErrors` is what the multi-field forms need to put messages against
 * individual inputs.
 */
export type ActionState = {
  error: string;
  fieldErrors?: Record<string, string[] | undefined>;
} | null;

/**
 * A server action shaped for `useActionState`. Form components take one of
 * these as a prop rather than importing a specific action, so the page can
 * bind route-specific arguments (such as where to redirect) before handing it
 * down.
 */
export type FormAction = (
  prevState: ActionState,
  formData: FormData,
) => Promise<ActionState>;
