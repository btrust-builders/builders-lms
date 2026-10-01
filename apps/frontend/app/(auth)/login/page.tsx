import { LoginForm } from "@/components/auth/login-form";

export const metadata = { title: "Login" };

/** Login — Figma node 12489:70744. */
export default function LoginPage() {
  return (
    <LoginForm
      title="Login to Btrust Builders Portal"
      description="Welcome back to your Btrust Builders portal. Enter your login details to access your dashboard."
      forgotPasswordHref="/forgot-password"
    />
  );
}
