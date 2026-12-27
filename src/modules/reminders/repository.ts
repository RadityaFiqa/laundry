import "server-only";
import { and, asc, desc, eq, gt, gte, isNull, lt, max, type SQL, sql } from "drizzle-orm";
import type { Executor } from "@/server/db/client";
import {
  customerActivity,
  customerPackageBalances,
  customerReminders,
  customers,
  orderItems,
  orders,
  payments,
} from "@/server/db/schema";
import type { Day } from "@/shared/lib/dates";

const lastReminders = (db: Executor) =>
  db
    .select({
      customerId: customerReminders.customerId,
      at: max(customerReminders.openedAt).as("last_reminder_at"),
    })
    .from(customerReminders)
    .groupBy(customerReminders.customerId)
    .as("last_reminder");

const hasPackage = (now: Date) => sql<boolean>`exists (select 1 from ${customerPackageBalances}
  where ${customerPackageBalances.customerId} = ${customers.id}
  and ${customerPackageBalances.remaining} > 0
  and ${customerPackageBalances.expiresAt} > ${now.toISOString()}::timestamptz)`;

/** Came at least once, not since `before`, and nothing of theirs is still running. */
const isAway = (shopId: string, before: Day, now: Date) =>
  and(
    eq(customers.shopId, shopId),
    isNull(customers.anonymizedAt),
    eq(customers.acceptsReminders, true),
    lt(customerActivity.lastOrderDate, before),
    eq(customerActivity.hasOpenOrder, false),
    sql`not ${hasPackage(now)}`,
  );

/** Who came most often is on top. Those who were reminded after `remindedSince` come last. */
export function listAway(
  db: Executor,
  shopId: string,
  input: { before: Day; now: Date; remindedSince: Date; offset: number; limit: number },
) {
  const last = lastReminders(db);
  return db
    .select({
      id: customers.id,
      name: customers.name,
      whatsapp: sql<string>`${customers.whatsapp}`,
      orderCount: sql<number>`${customerActivity.orderCount}`,
      lastVisitOn: sql<Day>`${customerActivity.lastOrderDate}`,
      remindedAt: last.at,
    })
    .from(customers)
    .innerJoin(customerActivity, eq(customerActivity.customerId, customers.id))
    .leftJoin(last, eq(last.customerId, customers.id))
    .where(isAway(shopId, input.before, input.now))
    .orderBy(
      sql`coalesce(${last.at} >= ${input.remindedSince.toISOString()}::timestamptz, false)`,
      desc(customerActivity.orderCount),
      asc(customers.name),
      asc(customers.id),
    )
    .limit(input.limit)
    .offset(input.offset);
}

export async function countAway(db: Executor, shopId: string, before: Day, now: Date) {
  const [row] = await db
    .select({ total: sql<number>`count(*)::integer` })
    .from(customers)
    .innerJoin(customerActivity, eq(customerActivity.customerId, customers.id))
    .where(isAway(shopId, before, now));
  return row?.total ?? 0;
}

/** Everything that decides whether this customer may be reminded. */
export async function findCandidate(db: Executor, shopId: string, id: string, now: Date) {
  const last = lastReminders(db);
  const [row] = await db
    .select({
      id: customers.id,
      name: customers.name,
      whatsapp: sql<string>`${customers.whatsapp}`,
      acceptsReminders: customers.acceptsReminders,
      orderCount: customerActivity.orderCount,
      lastVisitOn: customerActivity.lastOrderDate,
      hasOpenOrder: customerActivity.hasOpenOrder,
      hasPackage: hasPackage(now),
      remindedAt: last.at,
    })
    .from(customers)
    .innerJoin(customerActivity, eq(customerActivity.customerId, customers.id))
    .leftJoin(last, eq(last.customerId, customers.id))
    .where(and(eq(customers.shopId, shopId), eq(customers.id, id), isNull(customers.anonymizedAt)));
  return row;
}

export async function findUsualService(db: Executor, customerId: string) {
  const [row] = await db
    .select({ name: orderItems.itemName })
    .from(orderItems)
    .innerJoin(orders, eq(orders.id, orderItems.orderId))
    .where(
      and(
        eq(orders.customerId, customerId),
        isNull(orders.cancelledAt),
        sql`${orderItems.serviceId} is not null`,
      ),
    )
    .groupBy(orderItems.itemName)
    .orderBy(desc(sql`count(*)`), asc(orderItems.itemName))
    .limit(1);
  return row?.name ?? null;
}

/**
 * One reminder at a time per branch, so the daily limit holds, and one at a time per customer, so
 * two cashiers cannot remind the same person.
 */
export async function lockForReminder(tx: Executor, shopId: string, customerId: string) {
  await tx.execute(
    sql`select pg_advisory_xact_lock(hashtextextended(${`reminders:${shopId}`}, 0))`,
  );
  await tx
    .select({ id: customers.id })
    .from(customers)
    .where(and(eq(customers.shopId, shopId), eq(customers.id, customerId)))
    .for("update");
}

const between = (shopId: string, from: Date, until: Date): SQL | undefined =>
  and(
    eq(customerReminders.shopId, shopId),
    gte(customerReminders.openedAt, from),
    lt(customerReminders.openedAt, until),
  );

export const countBetween = (db: Executor, shopId: string, from: Date, until: Date) =>
  db.$count(customerReminders, between(shopId, from, until));

export async function findReminder(db: Executor, id: string) {
  const [row] = await db.select().from(customerReminders).where(eq(customerReminders.id, id));
  return row;
}

export async function insertReminder(db: Executor, row: typeof customerReminders.$inferInsert) {
  await db.insert(customerReminders).values(row);
}

/**
 * Who came back. An order belongs to the last reminder before it, so it never counts twice.
 * Cancelled orders and voided payments do not count.
 */
export async function sumReturns(
  db: Executor,
  shopId: string,
  input: { from: Date; until: Date; withinDays: number },
) {
  const visits = db
    .select({
      orderId: orders.id,
      // The table names are written out: both tables have a customer_id.
      reminderId: sql<string>`(select r.id from ${customerReminders} r
        where r.customer_id = ${orders}.customer_id
        and r.opened_at <= ${orders}.received_at
        and r.opened_at > ${orders}.received_at - make_interval(days => ${input.withinDays})
        order by r.opened_at desc limit 1)`.as("reminder_id"),
    })
    .from(orders)
    .where(
      and(eq(orders.shopId, shopId), isNull(orders.cancelledAt), gt(orders.receivedAt, input.from)),
    )
    .as("visits");
  const [row] = await db
    .select({
      returned: sql<number>`count(distinct ${customerReminders.id})::integer`,
      income: sql<string>`coalesce(sum(${payments.amount}), 0)`,
    })
    .from(visits)
    .innerJoin(customerReminders, eq(customerReminders.id, visits.reminderId))
    .leftJoin(payments, and(eq(payments.orderId, visits.orderId), isNull(payments.voidedAt)))
    .where(between(shopId, input.from, input.until));
  return { returned: row?.returned ?? 0, income: Number(row?.income ?? 0) };
}
