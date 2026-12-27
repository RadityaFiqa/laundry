import "server-only";
import { and, asc, count, desc, eq, gt, ilike, inArray, isNull, or, sql, sum } from "drizzle-orm";
import type { Executor } from "@/server/db/client";
import {
  customerActivity,
  customerPackageBalances,
  customers,
  orderBalances,
  orderItems,
  orders,
  packageUsages,
} from "@/server/db/schema";
import type { CreateCustomerInput, UpdateCustomerInput } from "./contract";

const columns = {
  id: customers.id,
  name: customers.name,
  whatsapp: sql<string>`coalesce(${customers.whatsapp}, '')`,
};
const contains = (value: string) => `%${value.replace(/[\\%_]/g, "\\$&")}%`;

/** Customers whose data was erased exist only to keep their old orders complete. */
const known = (shopId: string) => and(eq(customers.shopId, shopId), isNull(customers.anonymizedAt));

/** Part of the name, or at least three digits of the number. */
function matches(query: string) {
  const digits = query.replace(/\D/g, "").replace(/^(62|0)/, "");
  return query
    ? or(
        ilike(customers.name, contains(query)),
        digits.length >= 3 ? ilike(customers.whatsapp, contains(digits)) : undefined,
      )
    : undefined;
}

export function search(db: Executor, shopId: string, query: string, limit: number) {
  return db
    .select({ ...columns, orderCount: count(orders.id) })
    .from(customers)
    .leftJoin(orders, eq(orders.customerId, customers.id))
    .where(and(known(shopId), matches(query)))
    .groupBy(customers.id)
    .orderBy(
      sql`${customers.name} ilike ${contains(query).slice(1)} desc`,
      sql`max(${orders.receivedAt}) desc nulls last`,
      asc(customers.name),
    )
    .limit(limit);
}

/** Kilos left on packages that still count. */
const quotas = (db: Executor, now: Date) =>
  db
    .select({
      customerId: customerPackageBalances.customerId,
      remaining: sum(customerPackageBalances.remaining).as("quota_remaining"),
    })
    .from(customerPackageBalances)
    .where(
      and(gt(customerPackageBalances.remaining, "0"), gt(customerPackageBalances.expiresAt, now)),
    )
    .groupBy(customerPackageBalances.customerId)
    .as("quota");

/** Who came last is on top. */
export function list(
  db: Executor,
  shopId: string,
  input: { query: string; now: Date; offset: number; limit: number },
) {
  const quota = quotas(db, input.now);
  return db
    .select({
      ...columns,
      orderCount: customerActivity.orderCount,
      lastVisitOn: customerActivity.lastOrderDate,
      remaining: quota.remaining,
    })
    .from(customers)
    .innerJoin(customerActivity, eq(customerActivity.customerId, customers.id))
    .leftJoin(quota, eq(quota.customerId, customers.id))
    .where(and(known(shopId), matches(input.query)))
    .orderBy(
      sql`${customerActivity.lastOrderDate} desc nulls last`,
      asc(sql`lower(${customers.name})`),
      asc(customers.id),
    )
    .limit(input.limit)
    .offset(input.offset);
}

export const countAll = (db: Executor, shopId: string, query: string) =>
  db.$count(customers, and(known(shopId), matches(query)));

export async function findDetail(db: Executor, shopId: string, id: string) {
  const [row] = await db
    .select({
      ...columns,
      notes: customers.notes,
      acceptsReminders: customers.acceptsReminders,
      createdAt: customers.createdAt,
      orderCount: customerActivity.orderCount,
      lastVisitOn: customerActivity.lastOrderDate,
      totalPaid: customerActivity.totalPaid,
    })
    .from(customers)
    .innerJoin(customerActivity, eq(customerActivity.customerId, customers.id))
    .where(and(known(shopId), eq(customers.id, id)));
  return row;
}

/** The newest orders with what was in them. Cancelled ones are left out. */
export async function listRecentOrders(db: Executor, customerId: string, limit: number) {
  const rows = await db
    .select({
      id: orders.id,
      orderDate: orders.orderDate,
      dailyNumber: orders.dailyNumber,
      status: orders.status,
      total: orderBalances.total,
      packageKilos: sql<string>`(select coalesce(sum(${packageUsages.quantity}), 0)
        from ${packageUsages} where ${packageUsages.orderId} = ${orders.id})`,
    })
    .from(orders)
    .innerJoin(orderBalances, eq(orderBalances.orderId, orders.id))
    .where(and(eq(orders.customerId, customerId), isNull(orders.cancelledAt)))
    .orderBy(desc(orders.receivedAt))
    .limit(limit);
  if (rows.length === 0) return [];
  const items = await db
    .select({
      orderId: orderItems.orderId,
      name: orderItems.itemName,
      unit: orderItems.unit,
      quantity: orderItems.quantity,
    })
    .from(orderItems)
    .where(
      inArray(
        orderItems.orderId,
        rows.map((row) => row.id),
      ),
    );
  return rows.map((row) => ({ ...row, items: items.filter((item) => item.orderId === row.id) }));
}

/** Whoever changes or uses this customer next waits until the transaction ends. */
export async function lock(tx: Executor, shopId: string, id: string) {
  const [row] = await tx
    .select(columns)
    .from(customers)
    .where(and(known(shopId), eq(customers.id, id)))
    .for("update");
  return row;
}

/** What still ties this customer to the shop. */
export async function findObligations(db: Executor, id: string, now: Date) {
  const quota = quotas(db, now);
  const [row] = await db
    .select({
      hasOpenOrder: customerActivity.hasOpenOrder,
      remaining: quota.remaining,
      balanceDue: sql<string>`(select coalesce(sum(${orderBalances.balanceDue}), 0)
        from ${orderBalances} join ${orders} on ${orders.id} = ${orderBalances.orderId}
        where ${orders.customerId} = ${customerActivity.customerId} and ${orders.cancelledAt} is null)`,
    })
    .from(customerActivity)
    .leftJoin(quota, eq(quota.customerId, customerActivity.customerId))
    .where(eq(customerActivity.customerId, id));
  return {
    hasOpenOrder: row?.hasOpenOrder ?? false,
    balanceDue: Number(row?.balanceDue ?? 0),
    packageKilos: Number(row?.remaining ?? 0),
  };
}

/** The row stays, so orders and reports keep adding up. */
export async function erase(db: Executor, id: string, name: string, now: Date) {
  await db
    .update(customers)
    .set({ name, whatsapp: null, notes: null, acceptsReminders: false, anonymizedAt: now })
    .where(eq(customers.id, id));
}

/** With `share`, the customer cannot be erased until the transaction ends. */
export async function findById(db: Executor, shopId: string, id: string, share = false) {
  const query = db
    .select(columns)
    .from(customers)
    .where(and(known(shopId), eq(customers.id, id)));
  const [row] = await (share ? query.for("share") : query);
  return row;
}

/** Returns nothing when the number is already registered. */
export async function insert(db: Executor, shopId: string, input: CreateCustomerInput) {
  const [row] = await db
    .insert(customers)
    .values({ ...input, shopId })
    .onConflictDoNothing({ target: [customers.shopId, customers.whatsapp] })
    .returning(columns);
  return row;
}

export async function findByWhatsapp(db: Executor, shopId: string, whatsapp: string) {
  const [row] = await db
    .select(columns)
    .from(customers)
    .where(and(eq(customers.shopId, shopId), eq(customers.whatsapp, whatsapp)));
  return row;
}

export async function update(db: Executor, shopId: string, { id, ...values }: UpdateCustomerInput) {
  const [row] = await db
    .update(customers)
    .set(values)
    .where(and(known(shopId), eq(customers.id, id)))
    .returning(columns);
  return row;
}
