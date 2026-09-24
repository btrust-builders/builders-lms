import { z } from "zod";
import { passwordField } from "@/lib/validation/password";

const optionalHandle = (max: number, pattern: RegExp, message: string) =>
  z
    .string()
    .trim()
    .max(max, `Must be ${max} characters or fewer`)
    .refine((v) => v === "" || pattern.test(v), { message });

/** Step 1 — "Let's Complete Your Registration" (Figma node 12489:71287). */
export const profileSchema = z.object({
  email: z.email("Enter a valid email address"),
  fullName: z.string().trim().min(2, "Enter your full name"),
  pathway: z.string().min(1, "Select a pathway"),
  engagementMode: z.string().min(1, "Select an engagement mode"),
  country: z.string().min(1, "Select your country"),
  timezone: z.string().min(1, "Select your time zone"),
  githubHandle: optionalHandle(
    64,
    /^(https?:\/\/)?(www\.)?github\.com\/[A-Za-z0-9-]{1,39}\/?$|^[A-Za-z0-9-]{1,39}$/,
    "Enter a GitHub username or profile URL",
  ),
  discordHandle: optionalHandle(
    37,
    /^@?[A-Za-z0-9._]{2,32}$/,
    "Enter a Discord username",
  ),
});

/** Everything the wizard sends to the server action on final submit. */
export const completeOnboardingSchema = profileSchema
  .extend({
    acceptedTerms: z
      .boolean()
      .refine((v) => v, { message: "You must accept the Terms & Conditions" }),
    password: passwordField,
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match",
  });

export type ProfileValues = z.infer<typeof profileSchema>;
