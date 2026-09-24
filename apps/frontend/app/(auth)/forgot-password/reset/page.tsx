import { ResetPasswordForm } from "@/components/auth/reset-password-form";
import { resetPassword } from "@/app/actions/auth";
import { requireParams, type SearchParams } from "@/lib/search-params";

export const metadata = { title: "Set new password" };

/** Set New Password — Figma node 12489:70998. */
export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const { email, code } = await requireParams(searchParams, ["email", "code"], "/forgot-password");

  return (
    <ResetPasswordForm
      action={resetPassword}
      email={email}
      code={code}
      title="Set New Password"
      submitLabel="Reset password"
    />
  );
}
