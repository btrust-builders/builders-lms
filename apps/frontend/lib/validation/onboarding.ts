import { z } from "zod";
import { passwordField } from "@/lib/validation/password";

/**
 * A required dropdown. Trimmed first because the UI can only submit an option
 * value or "", but a hand-rolled POST can send whitespace.
 */
const choice = (message: string) => z.string().trim().min(1, message);

/**
 * A required social handle. The patterns already reject "", so requiredness
 * needs no separate check — `max` is here only to give a clearer message than
 * the pattern would on an over-long value.
 */
const handle = (max: number, pattern: RegExp, message: string) =>
  z
    .string()
    .trim()
    .max(max, `Must be ${max} characters or fewer`)
    .regex(pattern, message);

/** Step 1 — "Let's Complete Your Registration" (Figma node 12489:71287). */
export const profileSchema = z.object({
  email: z.email("Enter a valid email address"),
  fullName: z.string().trim().min(2, "Enter your full name"),
  pathway: choice("Select a pathway"),
  engagementMode: choice("Select an engagement mode"),
  country: choice("Select your country"),
  timezone: choice("Select your time zone"),
  githubHandle: handle(
    64,
    /^(https?:\/\/)?(www\.)?github\.com\/[A-Za-z0-9-]{1,39}\/?$|^[A-Za-z0-9-]{1,39}$/,
    "Enter your GitHub username or profile URL",
  ),
  discordHandle: handle(37, /^@?[A-Za-z0-9._]{2,32}$/, "Enter your Discord username"),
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
