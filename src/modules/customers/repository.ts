import "server-only";
import {
  and,
  asc,
  count,
  eq,
  gt,
  ilike,
  isNotNull,
  isNull,
  max,
  min,
  or,
  sql,
  sum,
} from "drizzle-orm";
import type { Executor } from "@/server/db/client";
import { customerPackageBalances, customers, orderItems, orders } from "@/server/db/schema";
import type { CreateCustomerInput, CustomerFilter, UpdateCustomerInput } from "./contract";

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

/** The last laundry of each customer. Selling a package alone is not laundry. */
const washing = (db: Executor) =>
  db
    .select({
      customerId: orders.customerId,
      lastWashAt: max(orders.receivedAt).as("last_wash_at"),
      isHere: sql<boolean>`bool_or(${orders.status} <> 'completed')`.as("is_here"),
    })
    .from(orders)
    .innerJoin(orderItems, eq(orderItems.orderId, orders.id))
    .where(and(isNull(orders.cancelledAt), isNotNull(orderItems.serviceId)))
    .groupBy(orders.customerId)
    .as("washing");

/** With the kilos left on packages that still count. */
export function list(
  db: Executor,
  shopId: string,
  input: { query: string; show: CustomerFilter; lapsedSince: Date; now: Date; limit: number },
) {
  const quota = db
    .select({
      customerId: customerPackageBalances.customerId,
      remaining: sum(customerPackageBalances.remaining).as("quota_remaining"),
      expiresAt: min(customerPackageBalances.expiresAt).as("quota_expires_at"),
    })
    .from(customerPackageBalances)
    .where(
      and(
        gt(customerPackageBalances.remaining, "0"),
        gt(customerPackageBalances.expiresAt, input.now),
      ),
    )
    .groupBy(customerPackageBalances.customerId)
    .as("quota");
  const washed = washing(db);
  const lapsed = and(
    // Someone who never washed counts from the day they were registered.
    sql`coalesce(${washed.lastWashAt}, ${customers.createdAt}) <= ${input.lapsedSince.toISOString()}::timestamptz`,
    sql`${washed.isHere} is not true`,
  );
  const only = { all: undefined, package: isNotNull(quota.customerId), lapsed };
  return (
    db
      .select({
        ...columns,
        lastWashAt: washed.lastWashAt,
        orderCount: db.$count(orders, eq(orders.customerId, customers.id)),
        remaining: quota.remaining,
        expiresAt: quota.expiresAt,
      })
      .from(customers)
      .leftJoin(quota, eq(quota.customerId, customers.id))
      .leftJoin(washed, eq(washed.customerId, customers.id))
      .where(and(known(shopId), matches(input.query), only[input.show]))
      // Who left most recently comes first.
      .orderBy(
        ...(input.show === "lapsed"
          ? [sql`coalesce(${washed.lastWashAt}, ${customers.createdAt}) desc`]
          : []),
        asc(sql`lower(${customers.name})`),
        asc(customers.id),
      )
      .limit(input.limit)
  );
}

export async function findActivity(db: Executor, shopId: string, id: string) {
  const washed = washing(db);
  const [row] = await db
    .select({
      ...columns,
      createdAt: customers.createdAt,
      lastWashAt: washed.lastWashAt,
      isHere: washed.isHere,
    })
    .from(customers)
    .leftJoin(washed, eq(washed.customerId, customers.id))
    .where(and(known(shopId), eq(customers.id, id)));
  return row;
}

export async function findById(db: Executor, shopId: string, id: string) {
  const [row] = await db
    .select(columns)
    .from(customers)
    .where(and(known(shopId), eq(customers.id, id)));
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
