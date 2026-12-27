import "server-only";
import { db, inTransaction, type Transaction } from "@/server/db/client";
import { AppError } from "@/shared/lib/app-error";
import type { Employee } from "./access";
import type { LoginInput, RecoverInput, VerifyInput } from "./contract";
import {
  decryptSecret,
  hashRecoveryCode,
  hashToken,
  matchTotpStep,
  newToken,
  verifyPassword,
} from "./crypto";
import {
  isLocked,
  LOCK_MINUTES,
  loginStep,
  PENDING_SESSION_MINUTES,
  SESSION_HOURS,
} from "./domain";
import * as repository from "./repository";

export const locked = () =>
  new AppError("LOCKED", `Terlalu banyak percobaan. Coba lagi ${LOCK_MINUTES} menit lagi.`);
export const expired = () => new AppError("UNAUTHENTICATED", "Waktu habis. Silakan masuk lagi.");
export const wrongCode = () =>
  new AppError("INVALID_CREDENTIALS", "Kode salah atau sudah dipakai. Tunggu kode berikutnya.");

export type SessionRow = NonNullable<Awaited<ReturnType<typeof repository.findSession>>>;
export type Opened = { token: string; expiresAt: Date };

const stateOf = ({ session, employee }: SessionRow) => ({
  verified: session.twoFactorVerifiedAt !== null,
  twoFactorEnabled: employee.totpEnabledAt !== null,
  mustChangePassword: employee.mustChangePassword,
});

/** For everything someone does with their own account. */
export async function requireStep(
  token: string | undefined,
  step: ReturnType<typeof loginStep>,
  now = new Date(),
) {
  const row = token ? await repository.findSession(db(), hashToken(token), now) : undefined;
  if (!row || loginStep(stateOf(row)) !== step) throw expired();
  return row;
}

export async function openSession(
  tx: Transaction,
  employee: { id: string; totpEnabledAt: Date | null },
  userAgent: string | null,
  now: Date,
): Promise<Opened> {
  const token = newToken();
  const expiresAt = new Date(now.getTime() + SESSION_HOURS * 3_600_000);
  await repository.insertSession(tx, {
    tokenHash: hashToken(token),
    employeeId: employee.id,
    userAgent: userAgent?.slice(0, 300),
    twoFactorVerifiedAt: employee.totpEnabledAt && now,
    expiresAt,
  });
  await repository.updateEmployee(tx, employee.id, { lastLoginAt: now });
  return { token, expiresAt };
}

/**
 * Checks email and password. People who turned on two-step verification get a short session that
 * can only be used to submit a code.
 */
export async function startLogin(input: LoginInput, userAgent: string | null = null) {
  const now = new Date();
  const found = await repository.findActiveByEmail(db(), input.email);
  const employee = found?.employee;
  if (employee && isLocked(employee.lockedUntil, now)) throw locked();
  if (!(await verifyPassword(employee?.passwordHash, input.password)) || !employee) {
    if (employee) await repository.recordFailedAttempt(db(), employee.id);
    throw new AppError("INVALID_CREDENTIALS", "Email atau kata sandi salah.");
  }
  if (!employee.approvedAt)
    throw new AppError(
      "RULE_VIOLATION",
      employee.role === "owner"
        ? "Pendaftaran belum selesai. Buka tautan yang kami kirim ke email Anda."
        : "Akun Anda masih menunggu persetujuan Pemilik.",
    );
  if (found.suspendedAt)
    throw new AppError("RULE_VIOLATION", "Laundry ini sedang dinonaktifkan. Hubungi kami.");
  if (!employee.totpEnabledAt)
    return inTransaction(employee.id, async (tx) => {
      const current = await repository.lockEmployee(tx, employee.id);
      if (current?.passwordHash !== employee.passwordHash || !current.isActive) throw expired();
      await repository.updateEmployee(tx, employee.id, {
        failedLoginAttempts: 0,
        lockedUntil: null,
      });
      return { ...(await openSession(tx, current, userAgent, now)), needsCode: false };
    });
  // The counter is cleared only after the code, or guessing codes would be free.
  const token = newToken();
  const expiresAt = new Date(now.getTime() + PENDING_SESSION_MINUTES * 60_000);
  await repository.insertSession(db(), {
    tokenHash: hashToken(token),
    employeeId: employee.id,
    userAgent: userAgent?.slice(0, 300),
    expiresAt,
  });
  return { token, expiresAt, needsCode: true };
}

/**
 * Uses up the pending session and opens a real one. The token is replaced, so an older cookie
 * value never gains access. Resets hold the same row lock and delete every session, so a reset
 * that lands halfway through a sign-in always wins.
 */
async function finishLogin(tx: Transaction, { employee, session }: SessionRow, now: Date) {
  const current = await repository.lockEmployee(tx, employee.id);
  if (!current?.isActive || !(await repository.deleteSession(tx, session.tokenHash)))
    throw expired();
  return openSession(tx, current, session.userAgent, now);
}

export async function completeLogin(pendingToken: string | undefined, input: VerifyInput) {
  const now = new Date();
  const pending = await requireStep(pendingToken, "verify", now);
  const { employee } = pending;
  if (isLocked(employee.lockedUntil, now)) throw locked();
  const step = employee.totpSecretEncrypted
    ? matchTotpStep(employee.email, decryptSecret(employee.totpSecretEncrypted), input.code, now)
    : null;
  const opened =
    step !== null &&
    (await inTransaction(employee.id, async (tx) =>
      (await repository.consumeTotpStep(tx, employee.id, step))
        ? finishLogin(tx, pending, now)
        : false,
    ));
  if (!opened) {
    await repository.recordFailedAttempt(db(), employee.id);
    throw wrongCode();
  }
  return opened;
}

/** The second step without the phone. Each recovery code works once. */
export async function recoverLogin(pendingToken: string | undefined, input: RecoverInput) {
  const now = new Date();
  const pending = await requireStep(pendingToken, "verify", now);
  const { employee } = pending;
  if (isLocked(employee.lockedUntil, now)) throw locked();
  const opened = await inTransaction(employee.id, async (tx) => {
    const codeHash = hashRecoveryCode(input.code);
    if (!(await repository.consumeRecoveryCode(tx, employee.id, codeHash))) return null;
    await repository.updateEmployee(tx, employee.id, { failedLoginAttempts: 0, lockedUntil: null });
    await repository.insertActivity(tx, employee, {
      action: "recovery_code_used",
      subjectId: employee.id,
    });
    return {
      ...(await finishLogin(tx, pending, now)),
      remainingCodes: await repository.countUnusedRecoveryCodes(tx, employee.id),
    };
  });
  if (!opened) {
    await repository.recordFailedAttempt(db(), employee.id);
    throw new AppError("INVALID_CREDENTIALS", "Kode cadangan salah atau sudah dipakai.");
  }
  return opened;
}

export async function getSession(token: string) {
  const row = await repository.findSession(db(), hashToken(token), new Date());
  if (!row) return null;
  const { id, name, role, businessId } = row.employee;
  return {
    step: loginStep(stateOf(row)),
    employee: { id, name, role, businessId } satisfies Employee,
  };
}

export async function logout(token: string | undefined) {
  if (token) await repository.deleteSession(db(), hashToken(token));
}
