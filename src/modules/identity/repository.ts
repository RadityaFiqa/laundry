import "server-only";
import {
  and,
  asc,
  desc,
  eq,
  exists,
  gt,
  inArray,
  isNotNull,
  isNull,
  lt,
  or,
  sql,
} from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import type { Executor } from "@/server/db/client";
import {
  activityLogs,
  businesses,
  employeeShops,
  employees,
  orders,
  passwordResets,
  recoveryCodes,
  sessions,
  shopOpeningHours,
  shops,
} from "@/server/db/schema";
import {
  type ActivityAction,
  type ActivityDetails,
  activityActionSchema,
  type EmployeeRole,
} from "./contract";
import { LOCK_MINUTES, MAX_FAILED_ATTEMPTS } from "./domain";

// --- Signing in

export async function findActiveByEmail(db: Executor, email: string) {
  const [row] = await db
    .select({ employee: employees, suspendedAt: businesses.suspendedAt })
    .from(employees)
    .innerJoin(businesses, eq(businesses.id, employees.businessId))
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
    .innerJoin(businesses, eq(businesses.id, employees.businessId))
    .where(
      and(
        eq(sessions.tokenHash, tokenHash),
        gt(sessions.expiresAt, now),
        eq(employees.isActive, true),
        isNull(businesses.suspendedAt),
      ),
    );
  return row;
}

export function listSessions(db: Executor, employeeId: string, now: Date) {
  return db
    .select()
    .from(sessions)
    .where(and(eq(sessions.employeeId, employeeId), gt(sessions.expiresAt, now)))
    .orderBy(desc(sessions.createdAt));
}

export async function deleteSessionById(db: Executor, employeeId: string, id: string) {
  const rows = await db
    .delete(sessions)
    .where(and(eq(sessions.id, id), eq(sessions.employeeId, employeeId)))
    .returning({ id: sessions.id });
  return rows.length === 1;
}

export async function deleteSessionsOf(db: Executor, employeeId: string) {
  await db.delete(sessions).where(eq(sessions.employeeId, employeeId));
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

// --- The laundry and its branches

export async function insertBusiness(db: Executor, row: typeof businesses.$inferInsert) {
  const [created] = await db.insert(businesses).values(row).returning();
  return created as typeof businesses.$inferSelect;
}

/** The first branch opens every day until the owner changes it. */
export async function insertFirstShop(db: Executor, row: typeof shops.$inferInsert) {
  const [created] = await db.insert(shops).values(row).returning({ id: shops.id });
  if (!created) return;
  await db.insert(shopOpeningHours).values(
    [1, 2, 3, 4, 5, 6, 7].map((weekday) => ({
      shopId: created.id,
      weekday,
      opensAt: "08:00",
      closesAt: "20:00",
    })),
  );
}

export async function findBusiness(db: Executor, by: { id: string } | { joinCode: string }) {
  const [row] = await db
    .select()
    .from(businesses)
    .where("id" in by ? eq(businesses.id, by.id) : eq(businesses.joinCode, by.joinCode));
  return row;
}

export async function updateBusiness(
  db: Executor,
  id: string,
  values: Partial<typeof businesses.$inferInsert>,
) {
  await db.update(businesses).set(values).where(eq(businesses.id, id));
}

/** Only while the registration is unfinished, when there is exactly one branch. */
export async function updateFirstShop(
  db: Executor,
  businessId: string,
  values: Partial<typeof shops.$inferInsert>,
) {
  await db.update(shops).set(values).where(eq(shops.businessId, businessId));
}

/** Laundries whose owner never opened the link. Nothing else can exist in them yet. */
export async function deleteUnfinished(tx: Executor, before: Date) {
  const approved = tx
    .select({ one: sql`1` })
    .from(employees)
    .where(and(eq(employees.businessId, businesses.id), isNotNull(employees.approvedAt)));
  const rows = await tx
    .select({ id: businesses.id })
    .from(businesses)
    .where(and(lt(businesses.createdAt, before), sql`not ${exists(approved)}`))
    .for("update");
  const ids = rows.map((row) => row.id);
  if (ids.length === 0) return 0;
  const people = tx
    .select({ id: employees.id })
    .from(employees)
    .where(inArray(employees.businessId, ids));
  const branches = tx.select({ id: shops.id }).from(shops).where(inArray(shops.businessId, ids));
  await tx.delete(passwordResets).where(inArray(passwordResets.employeeId, people));
  await tx.delete(sessions).where(inArray(sessions.employeeId, people));
  await tx.delete(activityLogs).where(inArray(activityLogs.businessId, ids));
  await tx.delete(employees).where(inArray(employees.businessId, ids));
  await tx.delete(shopOpeningHours).where(inArray(shopOpeningHours.shopId, branches));
  await tx.delete(shops).where(inArray(shops.businessId, ids));
  await tx.delete(businesses).where(inArray(businesses.id, ids));
  return ids.length;
}

export async function deleteExpired(db: Executor, before: Date) {
  await db.delete(sessions).where(lt(sessions.expiresAt, before));
  await db.delete(passwordResets).where(lt(passwordResets.expiresAt, before));
}

type Person = { id: string; businessId: string; role: EmployeeRole };

/** The one rule that decides who may enter a branch. */
function reachableBy(db: Executor, person: Person) {
  const sameBusiness = and(eq(shops.businessId, person.businessId), eq(shops.isActive, true));
  if (person.role === "owner") return sameBusiness;
  const assigned = db
    .select({ one: sql`1` })
    .from(employeeShops)
    .where(and(eq(employeeShops.shopId, shops.id), eq(employeeShops.employeeId, person.id)));
  return and(sameBusiness, exists(assigned));
}

const shopSummary = { id: shops.id, code: shops.code, name: shops.name, timeZone: shops.timeZone };

export function listReachableShops(db: Executor, person: Person) {
  return db
    .select(shopSummary)
    .from(shops)
    .where(reachableBy(db, person))
    .orderBy(asc(shops.createdAt));
}

export async function findReachableShop(db: Executor, person: Person, code: string) {
  const [row] = await db
    .select(shopSummary)
    .from(shops)
    .where(and(eq(shops.code, code), reachableBy(db, person)));
  return row;
}

// --- Employees

/** Makes requests for one business wait for each other, so limits hold under load. */
export async function lockBusiness(tx: Executor, businessId: string) {
  await tx
    .select({ id: businesses.id })
    .from(businesses)
    .where(eq(businesses.id, businessId))
    .for("update");
}

export function countPending(db: Executor, businessId: string) {
  return db.$count(
    employees,
    and(eq(employees.businessId, businessId), isNull(employees.approvedAt)),
  );
}

/** Returns nothing when the email is already registered. */
export async function insertEmployee(db: Executor, row: typeof employees.$inferInsert) {
  const [created] = await db
    .insert(employees)
    .values(row)
    .onConflictDoNothing({ target: employees.email })
    .returning();
  return created;
}

export function listEmployees(db: Executor, businessId: string) {
  return db
    .select()
    .from(employees)
    .where(eq(employees.businessId, businessId))
    .orderBy(asc(employees.createdAt));
}

export function listAssignments(db: Executor, businessId: string) {
  return db.select().from(employeeShops).where(eq(employeeShops.businessId, businessId));
}

const pendingIn = (businessId: string, id: string) =>
  and(eq(employees.id, id), eq(employees.businessId, businessId), isNull(employees.approvedAt));

export async function approve(db: Executor, businessId: string, id: string, role: EmployeeRole) {
  const rows = await db
    .update(employees)
    .set({ role, approvedAt: new Date() })
    .where(pendingIn(businessId, id))
    .returning({ id: employees.id });
  return rows.length === 1;
}

/** Replaces the branches of one employee. Returns how many of the branches exist in this business. */
export async function assignShops(
  db: Executor,
  businessId: string,
  employeeId: string,
  ids: string[],
) {
  await db.delete(employeeShops).where(eq(employeeShops.employeeId, employeeId));
  if (ids.length === 0) return 0;
  const found = await db
    .select({ shopId: shops.id })
    .from(shops)
    .where(and(eq(shops.businessId, businessId), inArray(shops.id, ids)));
  if (found.length > 0)
    await db.insert(employeeShops).values(found.map((s) => ({ businessId, employeeId, ...s })));
  return found.length;
}

/** Only a pending request can be removed. Approved accounts are deactivated instead. */
export async function deletePending(db: Executor, businessId: string, id: string) {
  const rows = await db
    .delete(employees)
    .where(pendingIn(businessId, id))
    .returning({ id: employees.id });
  return rows.length === 1;
}

/** Everyone who changes accounts takes this lock first, so owners cannot remove each other at once. */
export async function lockActiveOwners(tx: Executor, businessId: string) {
  const rows = await tx
    .select({ id: employees.id })
    .from(employees)
    .where(
      and(
        eq(employees.businessId, businessId),
        eq(employees.role, "owner"),
        eq(employees.isActive, true),
        isNotNull(employees.approvedAt),
      ),
    )
    .orderBy(asc(employees.id))
    .for("update");
  return rows.map((row) => row.id);
}

// --- Links that prove someone may choose a password, or finish a registration

export async function findByEmail(db: Executor, email: string) {
  const [row] = await db.select().from(employees).where(eq(employees.email, email));
  return row;
}

export function countRecentLinks(db: Executor, employeeId: string, since: Date) {
  return db.$count(
    passwordResets,
    and(
      eq(passwordResets.employeeId, employeeId),
      isNull(passwordResets.createdBy),
      gt(passwordResets.createdAt, since),
    ),
  );
}

export async function insertLink(db: Executor, row: typeof passwordResets.$inferInsert) {
  await db.insert(passwordResets).values(row);
}

/** Marks the link as used and returns its owner. A second use returns nothing. */
export async function consumeLink(db: Executor, tokenHash: string, now: Date) {
  const [row] = await db
    .update(passwordResets)
    .set({ usedAt: now })
    .where(
      and(
        eq(passwordResets.tokenHash, tokenHash),
        isNull(passwordResets.usedAt),
        gt(passwordResets.expiresAt, now),
      ),
    )
    .returning({ employeeId: passwordResets.employeeId });
  return row?.employeeId;
}

export async function consumeLinksOf(db: Executor, employeeId: string, now: Date) {
  await db
    .update(passwordResets)
    .set({ usedAt: now })
    .where(and(eq(passwordResets.employeeId, employeeId), isNull(passwordResets.usedAt)));
}

// --- What happened

type Actor = { id: string; businessId: string; shopId?: string };

/** The branch is stored too when the person was working inside one. */
export async function insertActivity(
  db: Executor,
  actor: Actor,
  row: { action: ActivityAction; subjectId: string; details?: ActivityDetails },
) {
  await db.insert(activityLogs).values({
    businessId: actor.businessId,
    shopId: actor.shopId,
    employeeId: actor.id,
    ...row,
  });
}

export function listActivity(db: Executor, businessId: string, limit: number) {
  const subject = alias(employees, "subject");
  return db
    .select({
      id: activityLogs.id,
      action: activityLogs.action,
      actorName: employees.name,
      subjectName: subject.name,
      orderDate: orders.orderDate,
      dailyNumber: orders.dailyNumber,
      shopName: shops.name,
      details: activityLogs.details,
      occurredAt: activityLogs.occurredAt,
    })
    .from(activityLogs)
    .innerJoin(employees, eq(employees.id, activityLogs.employeeId))
    .leftJoin(subject, eq(subject.id, activityLogs.subjectId))
    .leftJoin(orders, eq(orders.id, activityLogs.subjectId))
    .leftJoin(shops, eq(shops.id, activityLogs.shopId))
    .where(
      and(
        eq(activityLogs.businessId, businessId),
        inArray(activityLogs.action, activityActionSchema.options),
      ),
    )
    .orderBy(desc(activityLogs.id))
    .limit(limit);
}
