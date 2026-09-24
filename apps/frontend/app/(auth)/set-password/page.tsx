import { ResetPasswordForm } from "@/components/auth/reset-password-form";
import { activateAccount } from "@/app/actions/auth";
import { requireParams, type SearchParams } from "@/lib/search-params";

export const metadata = { title: "Set your password" };

/**
 * "Set Your Password" / account activation — Figma node 12489:71132.
 *
 * Not admin-specific despite the design's placement: any invited user
 * activating an account lands here, and they are not signed in yet, so this
 * cannot sit under the role-gated /admin section.
 *
 * There is no invite-token table or endpoint in the backend, so activation
 * reuses the reset-code flow: the invite carries the ordinary 6-digit code and
 * arrives at /set-password?email=…&code=…, which posts to /auth/reset-password.
 * Unlike a reset this signs the user in — see `activateAccount`.
 */
export default async function SetPasswordPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const { email, code } = await requireParams(searchParams, ["email", "code"], "/forgot-password");

  return (
    <ResetPasswordForm
      action={activateAccount}
      email={email}
      code={code}
      title="Set Your Password"
      description="Create a strong password to access your Btrust Builders dashboard"
      submitLabel="Activate account"
      showBackLink={false}
    />
  );
}
