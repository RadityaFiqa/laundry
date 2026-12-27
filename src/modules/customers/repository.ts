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

const columns = { id: customers.id, name: customers.name, whatsapp: customers.whatsapp };
const contains = (value: string) => `%${value.replace(/[\\%_]/g, "\\$&")}%`;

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

export function search(db: Executor, query: string, limit: number) {
  return db
    .select({ ...columns, orderCount: count(orders.id) })
    .from(customers)
    .leftJoin(orders, eq(orders.customerId, customers.id))
    .where(matches(query))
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
        remindedAt: customers.remindedAt,
        lastWashAt: washed.lastWashAt,
        orderCount: db.$count(orders, eq(orders.customerId, customers.id)),
        remaining: quota.remaining,
        expiresAt: quota.expiresAt,
      })
      .from(customers)
      .leftJoin(quota, eq(quota.customerId, customers.id))
      .leftJoin(washed, eq(washed.customerId, customers.id))
      .where(and(matches(input.query), only[input.show]))
      // Who was not reminded yet comes first, then who left most recently.
      .orderBy(
        ...(input.show === "lapsed"
          ? [
              sql`${customers.remindedAt} asc nulls first`,
              sql`coalesce(${washed.lastWashAt}, ${customers.createdAt}) desc`,
            ]
          : []),
        asc(sql`lower(${customers.name})`),
        asc(customers.id),
      )
      .limit(input.limit)
  );
}

export async function findActivity(db: Executor, id: string) {
  const washed = washing(db);
  const [row] = await db
    .select({
      ...columns,
      createdAt: customers.createdAt,
      remindedAt: customers.remindedAt,
      lastWashAt: washed.lastWashAt,
      isHere: washed.isHere,
    })
    .from(customers)
    .leftJoin(washed, eq(washed.customerId, customers.id))
    .where(eq(customers.id, id));
  return row;
}

export async function markReminded(db: Executor, id: string, at: Date) {
  await db.update(customers).set({ remindedAt: at }).where(eq(customers.id, id));
}

export async function findById(db: Executor, id: string) {
  const [row] = await db.select(columns).from(customers).where(eq(customers.id, id));
  return row;
}

/** Returns nothing when the number is already registered. */
export async function insert(db: Executor, input: CreateCustomerInput) {
  const [row] = await db
    .insert(customers)
    .values(input)
    .onConflictDoNothing({ target: customers.whatsapp })
    .returning(columns);
  return row;
}

export async function findByWhatsapp(db: Executor, whatsapp: string) {
  const [row] = await db.select(columns).from(customers).where(eq(customers.whatsapp, whatsapp));
  return row;
}

export async function update(db: Executor, { id, ...values }: UpdateCustomerInput) {
  const [row] = await db
    .update(customers)
    .set(values)
    .where(eq(customers.id, id))
    .returning(columns);
  return row;
}
