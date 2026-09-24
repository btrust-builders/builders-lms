import { SuccessScreen } from "@/components/ui/success-screen";

export const metadata = { title: "Password reset" };

/** All Done! — Figma node 12489:71183. */
export default function PasswordResetDonePage() {
  return (
    <SuccessScreen
      title="All Done!"
      description="Your password has been reset. Login to access your dashboard"
      cta={{ label: "Login", href: "/login" }}
    />
  );
}
