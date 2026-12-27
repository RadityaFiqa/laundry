import "server-only";
import { and, asc, desc, eq, gt, inArray, isNull, lt, or, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import type { Executor } from "@/server/db/client";
import { activityLogs, employees, orders, recoveryCodes, sessions, shop } from "@/server/db/schema";
import { type ActivityAction, type ActivityDetails, activityActionSchema } from "./contract";
import { LOCK_MINUTES, MAX_FAILED_ATTEMPTS } from "./domain";

export async function findActiveByEmail(db: Executor, email: string) {
  const [row] = await db
    .select()
    .from(employees)
    .where(and(eq(employees.email, email), eq(employees.isActive, true)));
  return row;
}

/** One statement, so parallel guesses cannot slip past the limit. */
export async function recordFailedAttempt(db: Executor, employeeId: string) {
  const reached = sql`${employees.failedLoginAttempts} + 1 >= ${MAX_FAILED_ATTEMPTS}`;
  await db
    .update(employees)
    .set({
      failedLoginAttempts: sql`case when ${reached} then 0 else ${employees.failedLoginAttempts} + 1 end`,
      lockedUntil: sql`case when ${reached} then now() + make_interval(mins => ${LOCK_MINUTES}) else ${employees.lockedUntil} end`,
    })
    .where(eq(employees.id, employeeId));
}

/** Accepts a step only once. Returns false when the code was already used. */
export async function consumeTotpStep(db: Executor, employeeId: string, step: number) {
  const rows = await db
    .update(employees)
    .set({ totpLastStep: step, failedLoginAttempts: 0, lockedUntil: null })
    .where(
      and(
        eq(employees.id, employeeId),
        or(isNull(employees.totpLastStep), lt(employees.totpLastStep, step)),
      ),
    )
    .returning({ id: employees.id });
  return rows.length === 1;
}

export async function insertSession(db: Executor, row: typeof sessions.$inferInsert) {
  await db.insert(sessions).values(row);
}

/** Returns false when the session was already gone. */
export async function deleteSession(db: Executor, tokenHash: string) {
  const rows = await db
    .delete(sessions)
    .where(eq(sessions.tokenHash, tokenHash))
    .returning({ employeeId: sessions.employeeId });
  return rows.length === 1;
}

export async function findSession(db: Executor, tokenHash: string, now: Date) {
  const [row] = await db
    .select({ session: sessions, employee: employees })
    .from(sessions)
    .innerJoin(employees, eq(employees.id, sessions.employeeId))
    .where(
      and(
        eq(sessions.tokenHash, tokenHash),
        gt(sessions.expiresAt, now),
        eq(employees.isActive, true),
      ),
    );
  return row;
}

/** Locks the row until the transaction ends. */
export async function lockEmployee(tx: Executor, id: string) {
  const [row] = await tx.select().from(employees).where(eq(employees.id, id)).for("update");
  return row;
}

export async function updateEmployee(
  db: Executor,
  id: string,
  values: Partial<typeof employees.$inferInsert>,
) {
  await db.update(employees).set(values).where(eq(employees.id, id));
}

export async function deleteSessionsOf(db: Executor, employeeId: string) {
  await db.delete(sessions).where(eq(sessions.employeeId, employeeId));
}

export async function replaceRecoveryCodes(db: Executor, employeeId: string, hashes: string[]) {
  await db.delete(recoveryCodes).where(eq(recoveryCodes.employeeId, employeeId));
  if (hashes.length > 0)
    await db.insert(recoveryCodes).values(hashes.map((codeHash) => ({ employeeId, codeHash })));
}

/** One statement, so the same code sent twice at once works only once. */
export async function consumeRecoveryCode(db: Executor, employeeId: string, codeHash: string) {
  const rows = await db
    .update(recoveryCodes)
    .set({ usedAt: new Date() })
    .where(
      and(
        eq(recoveryCodes.employeeId, employeeId),
        eq(recoveryCodes.codeHash, codeHash),
        isNull(recoveryCodes.usedAt),
      ),
    )
    .returning({ id: recoveryCodes.id });
  return rows.length === 1;
}

export function countUnusedRecoveryCodes(db: Executor, employeeId: string) {
  return db.$count(
    recoveryCodes,
    and(eq(recoveryCodes.employeeId, employeeId), isNull(recoveryCodes.usedAt)),
  );
}

export function listEmployees(db: Executor) {
  return db
    .select({
      id: employees.id,
      name: employees.name,
      email: employees.email,
      role: employees.role,
      isActive: employees.isActive,
      totpEnabledAt: employees.totpEnabledAt,
    })
    .from(employees)
    .orderBy(desc(employees.isActive), asc(employees.role), asc(employees.name));
}

/** Returns nothing when the email is taken. */
export async function insertEmployee(db: Executor, row: typeof employees.$inferInsert) {
  const [created] = await db
    .insert(employees)
    .values(row)
    .onConflictDoNothing({ target: employees.email })
    .returning({ id: employees.id });
  return created;
}

/** Everyone who changes accounts takes this lock first, so owners cannot remove each other at once. */
export async function lockActiveOwners(tx: Executor) {
  const rows = await tx
    .select({ id: employees.id })
    .from(employees)
    .where(and(eq(employees.role, "owner"), eq(employees.isActive, true)))
    .orderBy(asc(employees.id))
    .for("update");
  return rows.map((row) => row.id);
}

/** Blocks other writers, for the moment the first owner is created. */
export async function lockEmployeeTable(tx: Executor) {
  await tx.execute(sql`lock table ${employees} in share row exclusive mode`);
}

export async function insertActivity(
  db: Executor,
  row: { actorId: string; action: ActivityAction; subjectId: string; details?: ActivityDetails },
) {
  await db.insert(activityLogs).values({
    employeeId: row.actorId,
    action: row.action,
    subjectId: row.subjectId,
    details: row.details,
  });
}

export function listActivity(db: Executor, limit: number) {
  const subject = alias(employees, "subject");
  return db
    .select({
      id: activityLogs.id,
      action: activityLogs.action,
      actorName: employees.name,
      subjectName: subject.name,
      orderDate: orders.orderDate,
      dailyNumber: orders.dailyNumber,
      details: activityLogs.details,
      occurredAt: activityLogs.occurredAt,
    })
    .from(activityLogs)
    .innerJoin(employees, eq(employees.id, activityLogs.employeeId))
    .leftJoin(subject, eq(subject.id, activityLogs.subjectId))
    .leftJoin(orders, eq(orders.id, activityLogs.subjectId))
    .where(inArray(activityLogs.action, activityActionSchema.options))
    .orderBy(desc(activityLogs.id))
    .limit(limit);
}

/** Read here rather than from the shop module, which depends on this one. */
export async function findTimeZone(db: Executor) {
  const [row] = await db.select({ timeZone: shop.timeZone }).from(shop);
  return row?.timeZone ?? "Asia/Jakarta";
}
