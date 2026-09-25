/**
 * The shape of a closed option list, and the one helper that builds a trivial
 * one.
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
