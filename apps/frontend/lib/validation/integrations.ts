import { z } from "zod";
import { MAX_API_KEY_CHARS, PROVIDER_SLUGS } from "@/lib/validation/integration-options";

/**
 * Connect an integration — Figma 12489:73117.
 *
 * The zod half of the split with ./integration-options. A CLIENT component
 * must import from ./integration-options directly, because reaching this
 * module pulls the whole of zod into its bundle (lesson 40).
 *
 * One schema covers both flows, and it does NOT take a `method` discriminator
 * from the client. Whether a key is required is a property of the provider,
 * which the action looks up anyway — letting the submitter choose which
 * validation applies to them is a hole that would survive the rewrite into a
 * real API. So `apiKey` is merely bounded here and required in the action,
 * where the provider is known.
 */
export const connectIntegrationSchema = z.object({
  slug: z.enum(PROVIDER_SLUGS, { message: "Choose an integration" }),
  apiKey: z.string().trim().max(MAX_API_KEY_CHARS, "That key is too long"),
  autoMigrate: z.boolean(),
  notifyOnError: z.boolean(),
});

export const disconnectIntegrationSchema = z.object({
  slug: z.enum(PROVIDER_SLUGS, { message: "Choose an integration" }),
});
