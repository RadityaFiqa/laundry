import "server-only";
import { toDataURL } from "qrcode";
import { db, type Executor, inTransaction } from "@/server/db/client";
import { AppError } from "@/shared/lib/app-error";
import type {
  ChangeOwnPasswordInput,
  ChangePasswordInput,
  EmployeeRole,
  LoginInput,
  RecoverInput,
  TwoFactorSetup,
  VerifyInput,
} from "./contract";
import {
  decryptSecret,
  encryptSecret,
  hashPassword,
  hashRecoveryCode,
  hashToken,
  matchTotpStep,
  newRecoveryCodes,
  newToken,
  newTotpSecret,
  totpFor,
  verifyPassword,
} from "./crypto";
import {
  canSetUpTwoFactor,
  isLocked,
  LOCK_MINUTES,
  loginStep,
  PENDING_SESSION_MINUTES,
  SESSION_HOURS,
} from "./domain";
import * as repository from "./repository";

export type Employee = { id: string; name: string; role: EmployeeRole };

const locked = () =>
  new AppError("LOCKED", `Terlalu banyak percobaan. Coba lagi ${LOCK_MINUTES} menit lagi.`);
const expired = () => new AppError("UNAUTHENTICATED", "Waktu habis. Silakan masuk lagi.");
const wrongCode = () =>
  new AppError("INVALID_CREDENTIALS", "Kode salah atau sudah dipakai. Tunggu kode berikutnya.");

type SessionRow = NonNullable<Awaited<ReturnType<typeof repository.findSession>>>;

const stateOf = ({ session, employee }: SessionRow) => ({
  verified: session.twoFactorVerifiedAt !== null,
  twoFactorEnabled: employee.totpEnabledAt !== null,
  mustChangePassword: employee.mustChangePassword,
  hasPendingSecret: employee.totpPendingSecretEncrypted !== null,
});

async function requireSession(token: string | undefined, now: Date) {
  const row = token ? await repository.findSession(db(), hashToken(token), now) : undefined;
  if (!row) throw expired();
  return row;
}

/**
 * Uses up the pending session. Resets hold the same row lock and delete every session, so a reset
 * that lands halfway through a sign-in always wins.
 */
async function consumePendingSession(tx: Executor, { employee, session }: SessionRow) {
  await repository.lockEmployee(tx, employee.id);
  if (!(await repository.deleteSession(tx, session.tokenHash))) throw expired();
}

async function openVerifiedSession(tx: Executor, employeeId: string, now: Date) {
  const token = newToken();
  const expiresAt = new Date(now.getTime() + SESSION_HOURS * 3_600_000);
  await repository.insertSession(tx, {
    tokenHash: hashToken(token),
    employeeId,
    twoFactorVerifiedAt: now,
    expiresAt,
  });
  return { token, expiresAt };
}

/** Step 1. The session it returns can only be used to finish signing in. */
export async function startLogin(input: LoginInput) {
  const now = new Date();
  const employee = await repository.findActiveByEmail(db(), input.email);
  if (employee && isLocked(employee.lockedUntil, now)) throw locked();
  if (!(await verifyPassword(employee?.passwordHash, input.password)) || !employee) {
    if (employee) await repository.recordFailedAttempt(db(), employee.id);
    throw new AppError("INVALID_CREDENTIALS", "Email atau kata sandi salah.");
  }
  // A fresh secret per sign-in: one seen by somebody else earlier is worthless.
  await repository.updateEmployee(db(), employee.id, {
    totpPendingSecretEncrypted: employee.totpEnabledAt ? null : encryptSecret(newTotpSecret()),
  });
  const token = newToken();
  const expiresAt = new Date(now.getTime() + PENDING_SESSION_MINUTES * 60_000);
  await repository.insertSession(db(), {
    tokenHash: hashToken(token),
    employeeId: employee.id,
    expiresAt,
  });
  return { token, expiresAt };
}

/** Step 2. The pending token is replaced, so an older cookie value never gains access. */
export async function completeLogin(pendingToken: string | undefined, input: VerifyInput) {
  const now = new Date();
  const pending = await requireSession(pendingToken, now);
  const { employee } = pending;
  if (loginStep(stateOf(pending)) !== "verify") throw expired();
  if (isLocked(employee.lockedUntil, now)) throw locked();
  const step = employee.totpSecretEncrypted
    ? matchTotpStep(employee.email, decryptSecret(employee.totpSecretEncrypted), input.code, now)
    : null;
  const opened =
    step !== null &&
    (await inTransaction(employee.id, async (tx) => {
      if (!(await repository.consumeTotpStep(tx, employee.id, step))) return false;
      await consumePendingSession(tx, pending);
      return openVerifiedSession(tx, employee.id, now);
    }));
  if (!opened) {
    await repository.recordFailedAttempt(db(), employee.id);
    throw wrongCode();
  }
  return opened;
}

/** Step 2 without the phone. It also prepares a new secret, so a lost phone can be replaced. */
export async function recoverLogin(pendingToken: string | undefined, input: RecoverInput) {
  const now = new Date();
  const pending = await requireSession(pendingToken, now);
  const { employee } = pending;
  if (loginStep(stateOf(pending)) !== "verify") throw expired();
  if (isLocked(employee.lockedUntil, now)) throw locked();
  const opened = await inTransaction(employee.id, async (tx) => {
    const codeHash = hashRecoveryCode(input.code);
    if (!(await repository.consumeRecoveryCode(tx, employee.id, codeHash))) return null;
    await repository.updateEmployee(tx, employee.id, {
      failedLoginAttempts: 0,
      lockedUntil: null,
      totpPendingSecretEncrypted: encryptSecret(newTotpSecret()),
    });
    await consumePendingSession(tx, pending);
    await repository.insertActivity(tx, {
      actorId: employee.id,
      action: "recovery_code_used",
      subjectId: employee.id,
    });
    return {
      ...(await openVerifiedSession(tx, employee.id, now)),
      remainingCodes: await repository.countUnusedRecoveryCodes(tx, employee.id),
    };
  });
  if (!opened) {
    await repository.recordFailedAttempt(db(), employee.id);
    throw new AppError("INVALID_CREDENTIALS", "Kode cadangan salah atau sudah dipakai.");
  }
  return opened;
}

export async function getTwoFactorSetup(token: string | undefined): Promise<TwoFactorSetup> {
  const row = await requireSession(token, new Date());
  const pending = row.employee.totpPendingSecretEncrypted;
  if (!pending || !canSetUpTwoFactor(stateOf(row))) throw expired();
  const secret = decryptSecret(pending);
  const uri = totpFor(row.employee.email, secret).toString();
  return { uri, secret, qr: await toDataURL(uri, { margin: 2, width: 360 }) };
}

/** The recovery codes are returned here and never again: only their hashes are stored. */
export async function enableTwoFactor(token: string | undefined, input: VerifyInput) {
  const now = new Date();
  const row = await requireSession(token, now);
  const { employee } = row;
  const pending = employee.totpPendingSecretEncrypted;
  if (!pending || !canSetUpTwoFactor(stateOf(row))) throw expired();
  if (isLocked(employee.lockedUntil, now)) throw locked();
  const step = matchTotpStep(employee.email, decryptSecret(pending), input.code, now);
  if (step === null) {
    await repository.recordFailedAttempt(db(), employee.id);
    throw wrongCode();
  }
  return inTransaction(employee.id, async (tx) => {
    const current = await repository.lockEmployee(tx, employee.id);
    // Another sign-in or a reset replaced the secret while this one was being typed.
    if (!current?.isActive || !current.totpPendingSecretEncrypted?.equals(pending)) throw expired();
    await repository.updateEmployee(tx, employee.id, {
      totpSecretEncrypted: pending,
      totpPendingSecretEncrypted: null,
      totpEnabledAt: now,
      totpLastStep: step,
      failedLoginAttempts: 0,
      lockedUntil: null,
    });
    const recoveryCodes = newRecoveryCodes();
    await repository.replaceRecoveryCodes(tx, employee.id, recoveryCodes.map(hashRecoveryCode));
    await repository.deleteSessionsOf(tx, employee.id);
    await repository.insertActivity(tx, {
      actorId: employee.id,
      action: "two_factor_enabled",
      subjectId: employee.id,
    });
    return { ...(await openVerifiedSession(tx, employee.id, now)), recoveryCodes };
  });
}

/** Signs out every other phone and returns a new session for this one. */
async function replacePassword({ employee }: SessionRow, password: string, now: Date) {
  const passwordHash = await hashPassword(password);
  return inTransaction(employee.id, async (tx) => {
    const current = await repository.lockEmployee(tx, employee.id);
    // The owner reset the account in the meantime: that reset wins.
    if (!current?.isActive || current.passwordHash !== employee.passwordHash) throw expired();
    await repository.updateEmployee(tx, employee.id, { passwordHash, mustChangePassword: false });
    await repository.deleteSessionsOf(tx, employee.id);
    await repository.insertActivity(tx, {
      actorId: employee.id,
      action: "password_changed",
      subjectId: employee.id,
    });
    return openVerifiedSession(tx, employee.id, now);
  });
}

/** Replaces a temporary password. */
export async function changePassword(token: string | undefined, input: ChangePasswordInput) {
  const now = new Date();
  const row = await requireSession(token, now);
  if (loginStep(stateOf(row)) !== "password") throw expired();
  if (await verifyPassword(row.employee.passwordHash, input.password))
    throw new AppError("RULE_VIOLATION", "Pilih kata sandi yang berbeda dari yang sementara.");
  return replacePassword(row, input.password, now);
}

/** Asks for the current password, so an unlocked phone is not enough to take over an account. */
export async function changeOwnPassword(token: string | undefined, input: ChangeOwnPasswordInput) {
  const now = new Date();
  const row = await requireSession(token, now);
  const { employee } = row;
  if (loginStep(stateOf(row)) !== "ready") throw expired();
  if (isLocked(employee.lockedUntil, now)) throw locked();
  if (!(await verifyPassword(employee.passwordHash, input.current))) {
    await repository.recordFailedAttempt(db(), employee.id);
    throw new AppError("INVALID_CREDENTIALS", "Kata sandi sekarang salah.");
  }
  return replacePassword(row, input.password, now);
}

export async function getSession(token: string) {
  const row = await repository.findSession(db(), hashToken(token), new Date());
  if (!row) return null;
  const state = stateOf(row);
  const { id, name, role } = row.employee;
  return {
    step: loginStep(state),
    canSetUpTwoFactor: canSetUpTwoFactor(state),
    employee: { id, name, role } satisfies Employee,
  };
}

export async function logout(token: string | undefined) {
  if (token) await repository.deleteSession(db(), hashToken(token));
}
