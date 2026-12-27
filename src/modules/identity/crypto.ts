import "server-only";
import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes } from "node:crypto";
import { hash, verify } from "@node-rs/argon2";
import { Secret, TOTP } from "otpauth";
import { env } from "@/server/env";
import { RECOVERY_CODE_LENGTH } from "./contract";

// Argon2id is the library default.
const ARGON = { memoryCost: 19_456, timeCost: 2, parallelism: 1 };
export const hashPassword = (password: string) => hash(password, ARGON);

let decoy: Promise<string> | undefined;
/** Unknown emails still cost one hash, so response time does not reveal who has an account. */
export async function verifyPassword(passwordHash: string | undefined, password: string) {
  decoy ??= hashPassword(randomBytes(16).toString("hex"));
  const matches = await verify(passwordHash ?? (await decoy), password);
  return passwordHash !== undefined && matches;
}

export const newToken = () => randomBytes(32).toString("base64url");
export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

const key = () => Buffer.from(env().TOTP_ENCRYPTION_KEY, "base64");

/** 32 characters without lookalikes (0/O, 1/I), so each random byte maps evenly. */
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const randomText = (length: number) =>
  Array.from(randomBytes(length), (byte) => ALPHABET[byte % ALPHABET.length]).join("");

/** Easy to read aloud and to type on a phone, for example k7mx-p4qd-9whr. */
export const newTemporaryPassword = () =>
  [randomText(4), randomText(4), randomText(4)].join("-").toLowerCase();

/** For addresses: a branch, or the link that employees join with. */
export const newCode = (length: number) => randomText(length).toLowerCase();

export const newRecoveryCodes = () =>
  Array.from({ length: 10 }, () => randomText(RECOVERY_CODE_LENGTH));

/** Keyed, because these codes are short enough to guess from a leaked database. */
export const hashRecoveryCode = (code: string) =>
  createHmac("sha256", key()).update(`recovery:${code}`).digest("hex");

/** AES-256-GCM. Layout: 12 bytes nonce, 16 bytes tag, ciphertext. */
export function encryptSecret(secret: string) {
  const nonce = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), nonce);
  const body = Buffer.concat([cipher.update(secret, "utf8"), cipher.final()]);
  return Buffer.concat([nonce, cipher.getAuthTag(), body]);
}

export function decryptSecret(value: Buffer) {
  const decipher = createDecipheriv("aes-256-gcm", key(), value.subarray(0, 12));
  decipher.setAuthTag(value.subarray(12, 28));
  return Buffer.concat([decipher.update(value.subarray(28)), decipher.final()]).toString("utf8");
}

export const newTotpSecret = () => new Secret({ size: 20 }).base32;

export function totpFor(email: string, secret: string) {
  return new TOTP({ issuer: "LaundryKu", label: email, secret: Secret.fromBase32(secret) });
}

/** Returns the matched 30-second step, or null. One step of clock drift is allowed. */
export function matchTotpStep(email: string, secret: string, code: string, now: Date) {
  const delta = totpFor(email, secret).validate({
    token: code,
    window: 1,
    timestamp: now.getTime(),
  });
  return delta === null ? null : Math.floor(now.getTime() / 30_000) + delta;
}
