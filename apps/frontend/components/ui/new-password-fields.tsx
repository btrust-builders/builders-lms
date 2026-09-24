import { PasswordInput } from "@/components/ui/password-input";

/**
 * The "Password" + "Re-type Password" pair shared by the onboarding step 3
 * screen (Figma node 12489:71092) and both Set-New-Password screens
 * (12489:70998 / 71045 / 71132).
 */
export function NewPasswordFields({
  fieldErrors,
}: {
  fieldErrors?: Record<string, string[] | undefined>;
}) {
  return (
    <>
      <PasswordInput
        label="Password"
        name="password"
        autoComplete="new-password"
        placeholder="Create a password"
        error={fieldErrors?.password?.[0]}
        showRequirements
      />
      <PasswordInput
        label="Re-type Password"
        name="confirmPassword"
        autoComplete="new-password"
        placeholder="Re-type your password"
        error={fieldErrors?.confirmPassword?.[0]}
      />
    </>
  );
}
