import "server-only";
import { toDataURL } from "qrcode";
import { db, inTransaction } from "@/server/db/client";
import { AppError } from "@/shared/lib/app-error";
import type {
  Account,
  ChangeOwnPasswordInput,
  ChangePasswordInput,
  DisableTwoFactorInput,
  TwoFactorSetup,
  VerifyInput,
} from "./contract";
import {
  decryptSecret,
  encryptSecret,
  hashPassword,
  hashRecoveryCode,
  matchTotpStep,
  newRecoveryCodes,
  newTotpSecret,
  totpFor,
  verifyPassword,
} from "./crypto";
import { deviceName, isLocked } from "./domain";
import * as repository from "./repository";
import {
  expired,
  locked,
  openSession,
  requireStep,
  type SessionRow,
  wrongCode,
} from "./session-service";

type Token = string | undefined;

/** What someone sees about their own account. */
export async function getAccount(token: Token): Promise<Account> {
  const now = new Date();
  const { employee, session } = await requireStep(token, "ready", now);
  const [business, sessions, recoveryCodesLeft] = await Promise.all([
    repository.findBusiness(db(), { id: employee.businessId }),
    repository.listSessions(db(), employee.id, now),
    repository.countUnusedRecoveryCodes(db(), employee.id),
  ]);
  const twoFactorEnabled = employee.totpEnabledAt !== null;
  return {
    name: employee.name,
    email: employee.email,
    role: employee.role,
    businessName: business?.name ?? "",
    passwordChangedAt: employee.passwordChangedAt.toISOString(),
    twoFactorEnabled,
    recoveryCodesLeft,
    sessions: sessions
      // A password alone is not signed in yet.
      .filter((row) => !twoFactorEnabled || row.twoFactorVerifiedAt)
      .map((row) => ({
        id: row.id,
        device: deviceName(row.userAgent),
        signedInAt: row.createdAt.toISOString(),
        isCurrent: row.tokenHash === session.tokenHash,
      })),
  };
}

export async function endSession(token: Token, id: string) {
  const { employee } = await requireStep(token, "ready");
  await inTransaction(employee.id, async (tx) => {
    if (await repository.deleteSessionById(tx, employee.id, id))
      await repository.insertActivity(tx, employee, {
        action: "session_ended",
        subjectId: employee.id,
      });
  });
}

/** Asked again for anything that weakens an account, so an unlocked phone is not enough. */
async function checkPassword({ employee }: SessionRow, password: string, now: Date) {
  if (isLocked(employee.lockedUntil, now)) throw locked();
  if (await verifyPassword(employee.passwordHash, password)) return;
  await repository.recordFailedAttempt(db(), employee.id);
  throw new AppError("INVALID_CREDENTIALS", "Kata sandi sekarang salah.");
}

/** Signs out every other phone and returns a new session for this one. */
async function replacePassword({ employee, session }: SessionRow, password: string, now: Date) {
  const passwordHash = await hashPassword(password);
  return inTransaction(employee.id, async (tx) => {
    const current = await repository.lockEmployee(tx, employee.id);
    // The password was replaced through a link in the meantime: that one wins.
    if (!current?.isActive || current.passwordHash !== employee.passwordHash) throw expired();
    await repository.updateEmployee(tx, employee.id, {
      passwordHash,
      passwordChangedAt: now,
      mustChangePassword: false,
      failedLoginAttempts: 0,
      lockedUntil: null,
    });
    await repository.consumeLinksOf(tx, employee.id, now);
    await repository.deleteSessionsOf(tx, employee.id);
    await repository.insertActivity(tx, employee, {
      action: "password_changed",
      subjectId: employee.id,
    });
    return openSession(tx, current, session.userAgent, now);
  });
}

/** Replaces the temporary password of an account made from the terminal. */
export async function changePassword(token: Token, input: ChangePasswordInput) {
  const now = new Date();
  const row = await requireStep(token, "password", now);
  if (await verifyPassword(row.employee.passwordHash, input.password))
    throw new AppError("RULE_VIOLATION", "Pilih kata sandi yang berbeda dari yang sementara.");
  return replacePassword(row, input.password, now);
}

export async function changeOwnPassword(token: Token, input: ChangeOwnPasswordInput) {
  const now = new Date();
  const row = await requireStep(token, "ready", now);
  await checkPassword(row, input.current, now);
  return replacePassword(row, input.password, now);
}

// --- Two-step verification, for whoever wants it

/** A fresh secret every time, waiting for the first code. */
export async function startTwoFactor(token: Token): Promise<TwoFactorSetup> {
  const { employee } = await requireStep(token, "ready");
  if (employee.totpEnabledAt)
    throw new AppError("CONFLICT", "Verifikasi 2 langkah sudah aktif di akun ini.");
  const secret = newTotpSecret();
  await inTransaction(employee.id, (tx) =>
    repository.updateEmployee(tx, employee.id, {
      totpPendingSecretEncrypted: encryptSecret(secret),
    }),
  );
  const uri = totpFor(employee.email, secret).toString();
  return { uri, secret, qr: await toDataURL(uri, { margin: 2, width: 360 }) };
}

/** The recovery codes are returned here and never again: only their hashes are stored. */
export async function enableTwoFactor(token: Token, input: VerifyInput) {
  const now = new Date();
  const { employee, session } = await requireStep(token, "ready", now);
  const pending = employee.totpPendingSecretEncrypted;
  if (!pending || employee.totpEnabledAt)
    throw new AppError("CONFLICT", "Kode QR ini tidak berlaku lagi. Mulai lagi dari awal.");
  if (isLocked(employee.lockedUntil, now)) throw locked();
  const step = matchTotpStep(employee.email, decryptSecret(pending), input.code, now);
  if (step === null) {
    await repository.recordFailedAttempt(db(), employee.id);
    throw wrongCode();
  }
  return inTransaction(employee.id, async (tx) => {
    const current = await repository.lockEmployee(tx, employee.id);
    // Another phone replaced the secret while this one was being typed.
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
    await repository.insertActivity(tx, employee, {
      action: "two_factor_enabled",
      subjectId: employee.id,
    });
    const opened = await openSession(
      tx,
      { id: employee.id, totpEnabledAt: now },
      session.userAgent,
      now,
    );
    return { ...opened, recoveryCodes };
  });
}

/** Needs the password and a code. A recovery code works too, for a phone that is gone. */
export async function disableTwoFactor(token: Token, input: DisableTwoFactorInput) {
  const now = new Date();
  const row = await requireStep(token, "ready", now);
  const { employee } = row;
  if (!employee.totpEnabledAt || !employee.totpSecretEncrypted) return;
  await checkPassword(row, input.password, now);
  const secret = decryptSecret(employee.totpSecretEncrypted);
  const isRecoveryCode = input.code.length !== 6;
  const step = isRecoveryCode ? null : matchTotpStep(employee.email, secret, input.code, now);
  const disabled = await inTransaction(employee.id, async (tx) => {
    const accepted = isRecoveryCode
      ? await repository.consumeRecoveryCode(tx, employee.id, hashRecoveryCode(input.code))
      : step !== null && (await repository.consumeTotpStep(tx, employee.id, step));
    if (!accepted) return false;
    await repository.updateEmployee(tx, employee.id, NO_TWO_FACTOR);
    await repository.replaceRecoveryCodes(tx, employee.id, []);
    await repository.insertActivity(tx, employee, {
      action: "two_factor_disabled",
      subjectId: employee.id,
    });
    return true;
  });
  if (disabled) return;
  await repository.recordFailedAttempt(db(), employee.id);
  throw wrongCode();
}

export const NO_TWO_FACTOR = {
  totpEnabledAt: null,
  totpSecretEncrypted: null,
  totpPendingSecretEncrypted: null,
  totpLastStep: null,
  failedLoginAttempts: 0,
  lockedUntil: null,
};
