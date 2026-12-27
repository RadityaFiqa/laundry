import "server-only";
import { db, inTransaction, type Transaction } from "@/server/db/client";
import { env } from "@/server/env";
import { AppError } from "@/shared/lib/app-error";
import { formatOrderNumber } from "@/shared/lib/order-number";
import type { Employee } from "./access";
import { NO_TWO_FACTOR } from "./account-service";
import {
  type Activity,
  activityActionSchema,
  activityDetailsSchema,
  type EmployeeAccessInput,
  type Team,
} from "./contract";
import { authorize } from "./domain";
import * as repository from "./repository";

const RECENT_CHANGES = 20;

/** For other modules, inside their own transaction. */
export const recordActivity = repository.insertActivity;

export async function getTeam(actor: Employee): Promise<Team> {
  authorize(actor, "employees:manage");
  const [business, shops, people, assignments] = await Promise.all([
    repository.findBusiness(db(), { id: actor.businessId }),
    repository.listReachableShops(db(), actor),
    repository.listEmployees(db(), actor.businessId),
    repository.listAssignments(db(), actor.businessId),
  ]);
  if (!business) throw new AppError("NOT_FOUND", "Laundry tidak ditemukan.");
  return {
    businessName: business.name,
    joinLink: new URL(`/join/${business.joinCode}`, env().APP_ORIGIN).href,
    registrationOpen: business.registrationOpen,
    shops: shops.map(({ id, name }) => ({ id, name })),
    pending: people
      .filter((person) => !person.approvedAt)
      .map(({ id, name, email, createdAt }) => ({
        id,
        name,
        email,
        requestedAt: createdAt.toISOString(),
      })),
    members: people
      .filter((person) => person.approvedAt)
      .sort((a, b) => Number(b.isActive) - Number(a.isActive))
      .map(({ id, name, email, role, isActive, totpEnabledAt, lastLoginAt }) => ({
        id,
        name,
        email,
        role,
        isActive,
        twoFactorEnabled: totpEnabledAt !== null,
        lastLoginAt: lastLoginAt?.toISOString() ?? null,
        isSelf: id === actor.id,
        shopIds: assignments.filter((a) => a.employeeId === id).map((a) => a.shopId),
      })),
  };
}

export async function listRecentChanges(actor: Employee): Promise<Activity[]> {
  authorize(actor, "employees:manage");
  const rows = await repository.listActivity(db(), actor.businessId, RECENT_CHANGES);
  return rows.map(({ details, action, occurredAt, orderDate, dailyNumber, ...row }) => ({
    ...row,
    action: activityActionSchema.parse(action),
    orderNumber: orderDate && dailyNumber ? formatOrderNumber(orderDate, dailyNumber) : null,
    details: activityDetailsSchema.parse(details ?? {}),
    occurredAt: occurredAt.toISOString(),
  }));
}

/**
 * Runs a change to someone else's account. Owners cannot change their own here, so a laundry
 * always keeps at least one active owner.
 */
function changeEmployee(
  actor: Employee,
  id: string,
  change: (
    tx: Transaction,
    employee: NonNullable<Awaited<ReturnType<typeof repository.lockEmployee>>>,
  ) => Promise<void>,
) {
  authorize(actor, "employees:manage");
  if (id === actor.id)
    throw new AppError("RULE_VIOLATION", "Akun Anda sendiri hanya bisa diubah Pemilik lain.");
  return inTransaction(actor.id, async (tx) => {
    // The role may have been taken away since the request started, so it is read under a lock.
    if (!(await repository.lockActiveOwners(tx, actor.businessId)).includes(actor.id))
      throw new AppError("FORBIDDEN", "Peran Anda tidak bisa melakukan ini.");
    const employee = await repository.lockEmployee(tx, id);
    if (!employee?.approvedAt || employee.businessId !== actor.businessId)
      throw new AppError("NOT_FOUND", "Karyawan tidak ditemukan.");
    await change(tx, employee);
  });
}

/** Works from the next request on: every request checks the role and the branch again. */
export async function changeAccess(actor: Employee, { id, role, shopIds }: EmployeeAccessInput) {
  await changeEmployee(actor, id, async (tx, employee) => {
    if (employee.role !== role) {
      await repository.updateEmployee(tx, id, { role });
      await repository.insertActivity(tx, actor, {
        action: "role_changed",
        subjectId: id,
        details: { role, previousRole: employee.role },
      });
    }
    const { businessId } = actor;
    const before = (await repository.listAssignments(tx, businessId))
      .filter((row) => row.employeeId === id)
      .map((row) => row.shopId);
    const wanted = role === "owner" ? [] : [...new Set(shopIds)];
    if (before.length === wanted.length && wanted.every((shopId) => before.includes(shopId)))
      return;
    const assigned = await repository.assignShops(tx, businessId, id, wanted);
    if (role === "owner") return;
    if (assigned === 0) throw new AppError("VALIDATION", "Pilih minimal satu cabang.");
    await repository.insertActivity(tx, actor, { action: "shops_changed", subjectId: id });
  });
}

export async function setEmployeeActive(actor: Employee, id: string, isActive: boolean) {
  await changeEmployee(actor, id, async (tx, employee) => {
    if (employee.isActive === isActive) return;
    await repository.updateEmployee(tx, id, { isActive });
    await repository.deleteSessionsOf(tx, id);
    await repository.consumeLinksOf(tx, id, new Date());
    await repository.insertActivity(tx, actor, {
      action: isActive ? "employee_activated" : "employee_deactivated",
      subjectId: id,
    });
  });
}

/** For someone who lost their phone and their recovery codes. */
export async function resetTwoFactor(actor: Employee, id: string) {
  await changeEmployee(actor, id, async (tx) => {
    await repository.updateEmployee(tx, id, NO_TWO_FACTOR);
    await repository.replaceRecoveryCodes(tx, id, []);
    await repository.deleteSessionsOf(tx, id);
    await repository.insertActivity(tx, actor, { action: "two_factor_reset", subjectId: id });
  });
}
