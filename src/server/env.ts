import "server-only";
import { z } from "zod";

const schema = z.object({
  DATABASE_URL: z.string().min(1),
  APP_ORIGIN: z.url(),
  TOTP_ENCRYPTION_KEY: z
    .string()
    .refine((v) => Buffer.from(v, "base64").length === 32, "must be 32 bytes, base64 encoded"),
});

let cached: z.infer<typeof schema> | undefined;

/** Read lazily so `next build` does not need production secrets. */
export function env() {
  cached ??= schema.parse(process.env);
  return cached;
}
