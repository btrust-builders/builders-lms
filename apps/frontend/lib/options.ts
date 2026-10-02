/**
 * The shape of an option list, and the helpers every list shares.
 *
 * Lives in lib/ rather than beside `Select` because the validation modules need
 * it too, and `lib/validation/*-options.ts` exists precisely to be the
 * dependency-light half of a split — having it reach into `components/ui` for a
 * two-field interface inverts that.
 */
export interface SelectOption {
  value: string;
  label: string;
}

/**
 * For a list whose stored value IS its label. Prefer real keys: a value that
 * doubles as display copy means a wording change silently invalidates stored
 * data. This exists for the lists that already shipped that way.
 */
export const identityOptions = (values: readonly string[]): readonly SelectOption[] =>
  values.map((value) => ({ value, label: value }));

/** An option's label for a stored value, falling back to the raw value. */
export const optionLabel = (options: readonly SelectOption[], value: string) =>
  options.find((o) => o.value === value)?.label ?? value;

/**
 * Accept either a value or a label, case-insensitively — invite links from the
 * ATS carry the human-readable name — and normalise it to the value. `""` when
 * nothing matches.
 */
export function resolveOption(options: readonly SelectOption[], input: string | null | undefined) {
  if (!input) return "";
  const needle = input.trim().toLowerCase();
  const hit = options.find(
    (o) => o.value.toLowerCase() === needle || o.label.toLowerCase() === needle,
  );
  return hit?.value ?? "";
}
