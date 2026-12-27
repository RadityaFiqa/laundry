import "server-only";
import {
  and,
  asc,
  between,
  eq,
  gt,
  gte,
  inArray,
  isNotNull,
  isNull,
  lt,
  ne,
  sql,
} from "drizzle-orm";
import type { Executor } from "@/server/db/client";
import {
  customerPackages,
  orderBalances,
  orderItems,
  orders,
  packages,
  packageUsages,
  payments,
} from "@/server/db/schema";
import type { Day } from "@/shared/lib/dates";

/** From the first instant up to, but not including, the last. Voided payments are left out. */
export const listPayments = (db: Executor, from: Date, until: Date) =>
  db
    .select({
      orderId: payments.orderId,
      orderDate: orders.orderDate,
      dailyNumber: orders.dailyNumber,
      amount: payments.amount,
      method: payments.method,
      paidAt: payments.paidAt,
    })
    .from(payments)
    .innerJoin(orders, eq(orders.id, payments.orderId))
    .where(and(gte(payments.paidAt, from), lt(payments.paidAt, until), isNull(payments.voidedAt)))
    .orderBy(asc(payments.paidAt));

/** What each line cost the customer in money, after kilos taken from a prepaid package. */
export async function listPayableLines(db: Executor, orderIds: string[]) {
  if (orderIds.length === 0) return [];
  // An order has one line per service, so the kilos belong to exactly one line.
  const covered = db
    .select({
      orderId: packageUsages.orderId,
      serviceId: packages.serviceId,
      amount: sql<number>`sum(${packageUsages.coveredAmount})`.as("amount"),
    })
    .from(packageUsages)
    .innerJoin(customerPackages, eq(customerPackages.id, packageUsages.customerPackageId))
    .innerJoin(packages, eq(packages.id, customerPackages.packageId))
    .groupBy(packageUsages.orderId, packages.serviceId)
    .as("covered");
  return db
    .select({
      orderId: orderItems.orderId,
      name: orderItems.itemName,
      unit: orderItems.unit,
      payable: sql<number>`(${orderItems.subtotal} - coalesce(${covered.amount}, 0))::integer`,
    })
    .from(orderItems)
    .leftJoin(
      covered,
      and(eq(covered.orderId, orderItems.orderId), eq(covered.serviceId, orderItems.serviceId)),
    )
    .where(inArray(orderItems.orderId, orderIds));
}

export const countNewOrders = (db: Executor, from: Day, to: Day) =>
  db.$count(orders, and(between(orders.orderDate, from, to), isNull(orders.cancelledAt)));

export async function sumReceivable(db: Executor) {
  const [row] = await db
    .select({ sum: sql<number>`coalesce(sum(${orderBalances.balanceDue}), 0)::integer` })
    .from(orderBalances)
    .innerJoin(orders, eq(orders.id, orderBalances.orderId))
    .where(and(isNull(orders.cancelledAt), gt(orderBalances.balanceDue, 0)));
  return row?.sum ?? 0;
}

export async function countAttention(db: Executor, now: Date) {
  const [row] = await db
    .select({
      late: sql<number>`count(*) filter (where ${orders.status} <> 'ready' and ${lt(orders.dueAt, now)})::integer`,
      held: sql<number>`count(*) filter (where ${isNotNull(orders.holdReason)})::integer`,
      ready: sql<number>`count(*) filter (where ${orders.status} = 'ready')::integer`,
    })
    .from(orders)
    .where(and(ne(orders.status, "completed"), isNull(orders.cancelledAt)));
  return row ?? { late: 0, held: 0, ready: 0 };
}
