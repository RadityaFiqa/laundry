import "server-only";
import { headers } from "next/headers";
import { AppError } from "@/shared/lib/app-error";
import { createRateLimit } from "./rate-limit";

/** Caddy adds the real address at the end. Anything before it could be made up. */
export const clientAddress = async () =>
  (await headers()).get("x-forwarded-for")?.split(",").at(-1)?.trim() ?? "local";

export const userAgent = async () => (await headers()).get("user-agent");

const MINUTE = 60_000;
/** Per address. A shop shares one address, so signing in gets more room than registering. */
const LIMITS = {
  login: createRateLimit({ limit: 60, windowMs: 10 * MINUTE }),
  register: createRateLimit({ limit: 10, windowMs: 60 * MINUTE }),
  join: createRateLimit({ limit: 20, windowMs: 60 * MINUTE }),
  reset: createRateLimit({ limit: 20, windowMs: 60 * MINUTE }),
};
/** Keeps one mailbox from being filled through many addresses. */
const mails = createRateLimit({ limit: 5, windowMs: 60 * MINUTE });

export async function limitAddress(what: keyof typeof LIMITS) {
  if (!LIMITS[what](await clientAddress()))
    throw new AppError("LOCKED", "Terlalu banyak percobaan. Coba lagi beberapa saat lagi.");
}

/** False once too many messages were asked for. The page answers the same either way. */
export const mayMail = (email: string) => mails(email.trim().toLowerCase());
