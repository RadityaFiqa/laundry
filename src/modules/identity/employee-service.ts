import "server-only";
import { db, inTransaction, type Transaction } from "@/server/db/client";
import { AppError } from "@/shared/lib/app-error";
import { formatOrderNumber } from "@/shared/lib/order-number";
import {
  activityActionSchema,
  activityDetailsSchema,
  type CreateEmployeeInput,
  type EmployeeRole,
} from "./contract";
import { hashPassword, newTemporaryPassword } from "./crypto";
import { authorize } from "./domain";
import * as repository from "./repository";
import type { Employee } from "./service";

const RECENT_CHANGES = 20;

/** The role may have been taken away since the request started, so it is read again under a lock. */
async function requireOwner(tx: Transaction, actor: Employee) {
  const owners = await repository.lockActiveOwners(tx);
  if (!owners.includes(actor.id))
    throw new AppError("FORBIDDEN", "Peran Anda tidak bisa melakukan ini.");
}

/**
 * Runs a change to someone else's account. Owners cannot change their own here, so the shop
 * always keeps at least one active owner.
 */
function changeEmployee<T>(
  actor: Employee,
  id: string,
  change: (
    tx: Transaction,
    employee: NonNullable<Awaited<ReturnType<typeof repository.lockEmployee>>>,
  ) => Promise<T>,
) {
  authorize(actor, "employees:manage");
  if (id === actor.id)
    throw new AppError("RULE_VIOLATION", "Akun Anda sendiri hanya bisa diubah Pemilik lain.");
  return inTransaction(actor.id, async (tx) => {
    await requireOwner(tx, actor);
    const employee = await repository.lockEmployee(tx, id);
    if (!employee) throw new AppError("NOT_FOUND", "Karyawan tidak ditemukan.");
    return change(tx, employee);
  });
}

export async function listEmployees(actor: Employee) {
  authorize(actor, "employees:manage");
  const rows = await repository.listEmployees(db());
  return rows.map(({ totpEnabledAt, ...row }) => ({
    ...row,
    twoFactorEnabled: totpEnabledAt !== null,
    isSelf: row.id === actor.id,
  }));
}

export async function listRecentChanges(actor: Employee) {
  authorize(actor, "employees:manage");
  const [timeZone, rows] = await Promise.all([
    repository.findTimeZone(db()),
    repository.listActivity(db(), RECENT_CHANGES),
  ]);
  return {
    timeZone,
    changes: rows.map(({ details, action, occurredAt, orderDate, dailyNumber, ...row }) => ({
      ...row,
      action: activityActionSchema.parse(action),
      orderNumber: orderDate && dailyNumber ? formatOrderNumber(orderDate, dailyNumber) : null,
      details: activityDetailsSchema.parse(details ?? {}),
      occurredAt: occurredAt.toISOString(),
    })),
  };
}

/** For other modules, inside their own transaction. */
export const recordActivity = repository.insertActivity;

export async function createEmployee(actor: Employee, input: CreateEmployeeInput) {
  authorize(actor, "employees:manage");
  const temporaryPassword = newTemporaryPassword();
  const passwordHash = await hashPassword(temporaryPassword);
  await inTransaction(actor.id, async (tx) => {
    await requireOwner(tx, actor);
    const created = await repository.insertEmployee(tx, {
      ...input,
      passwordHash,
      mustChangePassword: true,
    });
    if (!created) throw new AppError("CONFLICT", "Email ini sudah dipakai karyawan lain.");
    await repository.insertActivity(tx, {
      actorId: actor.id,
      action: "employee_created",
      subjectId: created.id,
      details: { role: input.role },
    });
  });
  return { temporaryPassword };
}

export async function changeRole(actor: Employee, id: string, role: EmployeeRole) {
  await changeEmployee(actor, id, async (tx, employee) => {
    if (employee.role === role) return;
    await repository.updateEmployee(tx, id, { role });
    await repository.deleteSessionsOf(tx, id);
    await repository.insertActivity(tx, {
      actorId: actor.id,
      action: "role_changed",
      subjectId: id,
      details: { role, previousRole: employee.role },
    });
  });
}

export async function setEmployeeActive(actor: Employee, id: string, isActive: boolean) {
  await changeEmployee(actor, id, async (tx, employee) => {
    if (employee.isActive === isActive) return;
    await repository.updateEmployee(tx, id, { isActive });
    await repository.deleteSessionsOf(tx, id);
    await repository.insertActivity(tx, {
      actorId: actor.id,
      action: isActive ? "employee_activated" : "employee_deactivated",
      subjectId: id,
    });
  });
}

export async function resetPassword(actor: Employee, id: string) {
  authorize(actor, "employees:manage");
  const temporaryPassword = newTemporaryPassword();
  const passwordHash = await hashPassword(temporaryPassword);
  await changeEmployee(actor, id, async (tx) => {
    await repository.updateEmployee(tx, id, {
      passwordHash,
      mustChangePassword: true,
      failedLoginAttempts: 0,
      lockedUntil: null,
    });
    await repository.deleteSessionsOf(tx, id);
    await repository.insertActivity(tx, {
      actorId: actor.id,
      action: "password_reset",
      subjectId: id,
    });
  });
  return { temporaryPassword };
}

export async function resetTwoFactor(actor: Employee, id: string) {
  await changeEmployee(actor, id, async (tx) => {
    await repository.updateEmployee(tx, id, {
      totpEnabledAt: null,
      totpSecretEncrypted: null,
      totpPendingSecretEncrypted: null,
      totpLastStep: null,
      failedLoginAttempts: 0,
      lockedUntil: null,
    });
    await repository.replaceRecoveryCodes(tx, id, []);
    await repository.deleteSessionsOf(tx, id);
    await repository.insertActivity(tx, {
      actorId: actor.id,
      action: "two_factor_reset",
      subjectId: id,
    });
  });
}
