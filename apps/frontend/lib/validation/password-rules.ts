import { PASSWORD_POLICY_MIN_LENGTH } from "@/lib/constants";

/**
 * The password policy shown on the "Secure Your Account" screen
 * (Figma node 12489:71092).
 *
 * Single source of truth: <PasswordRequirements> renders this list and
 * `passwordField` in ./password validates against it, so the checklist and
 * the schema cannot drift apart.
 *
 * Deliberately kept free of any zod import. <PasswordRequirements> is reached
 * from <PasswordInput>, which six client routes render, and a zod import here
 * would drag the whole zod graph across the "use client" boundary on every one
 * of them — ~63 kB gzip for routes that never parse anything in the browser.
 *
 * NOTE: this policy is enforced client-side and in the server action only.
 * The Rust backend enforces its own, looser, minimum, so a direct API call
 * can still set a weaker password.
 */
export const PASSWORD_RULES = [
  { id: "lowercase", label: "abc", test: (v: string) => /[a-z]/.test(v) },
  { id: "uppercase", label: "ABC", test: (v: string) => /[A-Z]/.test(v) },
  { id: "digit", label: "123", test: (v: string) => /\d/.test(v) },
  { id: "symbol", label: "#&$@", test: (v: string) => /[^A-Za-z0-9]/.test(v) },
  {
    id: "length",
    label: `${PASSWORD_POLICY_MIN_LENGTH}+ Characters`,
    test: (v: string) => v.length >= PASSWORD_POLICY_MIN_LENGTH,
  },
] as const;

export type PasswordRuleId = (typeof PASSWORD_RULES)[number]["id"];

export function unmetPasswordRules(value: string) {
  return PASSWORD_RULES.filter((rule) => !rule.test(value));
}
