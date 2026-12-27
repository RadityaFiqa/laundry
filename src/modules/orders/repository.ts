import "server-only";
import {
  and,
  asc,
  count,
  desc,
  eq,
  ilike,
  inArray,
  isNull,
  lt,
  max,
  ne,
  or,
  type SQL,
  sql,
} from "drizzle-orm";
import type { Executor } from "@/server/db/client";
import {
  customers,
  dailyOrderCounters,
  employees,
  orderBalances,
  orderItems,
  orderStatusEvents,
  orders,
} from "@/server/db/schema";
import type { Day } from "@/shared/lib/dates";
import { parseOrderNumber } from "@/shared/lib/order-number";
import type { OrderStatus } from "./contract";

const cardColumns = {
  id: orders.id,
  orderDate: orders.orderDate,
  dailyNumber: orders.dailyNumber,
  customerName: customers.name,
  status: orders.status,
  dueAt: orders.dueAt,
  holdReason: orders.holdReason,
  shelf: orders.shelf,
  cancelledAt: orders.cancelledAt,
  subtotal: orderBalances.subtotal,
  discountAmount: orderBalances.discountAmount,
  packageCovered: orderBalances.packageCovered,
  total: orderBalances.total,
  paid: orderBalances.paid,
  balanceDue: orderBalances.balanceDue,
};

const cards = (db: Executor, shopId: string, ...conditions: (SQL | undefined)[]) =>
  db
    .select(cardColumns)
    .from(orders)
    .innerJoin(customers, eq(customers.id, orders.customerId))
    .innerJoin(orderBalances, eq(orderBalances.orderId, orders.id))
    .where(and(eq(orders.shopId, shopId), ...conditions));

export const listActive = (db: Executor, shopId: string) =>
  cards(db, shopId, ne(orders.status, "completed"), isNull(orders.cancelledAt)).orderBy(
    asc(orders.dueAt),
  );

const inShop = (shopId: string, id: string) => and(eq(orders.shopId, shopId), eq(orders.id, id));

const contains = (value: string) => `%${value.replace(/[\\%_]/g, "\\$&")}%`;

/** By customer name or order number, including finished and cancelled orders. */
export function search(db: Executor, shopId: string, query: string, limit: number) {
  const number = parseOrderNumber(query);
  return cards(
    db,
    shopId,
    or(
      ilike(customers.name, contains(query)),
      number
        ? and(
            eq(orders.dailyNumber, number.dailyNumber),
            sql`to_char(${orders.orderDate}, 'DDMM') = ${number.day + number.month}`,
          )
        : undefined,
      /^\d{1,4}$/.test(query) ? eq(orders.dailyNumber, Number(query)) : undefined,
    ),
  )
    .orderBy(desc(orders.receivedAt))
    .limit(limit);
}

export async function findDetail(db: Executor, shopId: string, id: string) {
  const [row] = await db
    .select({
      ...cardColumns,
      customerId: orders.customerId,
      whatsapp: customers.whatsapp,
      receivedAt: orders.receivedAt,
      completedAt: orders.completedAt,
      bagCount: orders.bagCount,
      notes: orders.notes,
      cancelReason: orders.cancelReason,
      cancelledBy: employees.name,
      trackingCode: orders.trackingCode,
    })
    .from(orders)
    .innerJoin(customers, eq(customers.id, orders.customerId))
    .innerJoin(orderBalances, eq(orderBalances.orderId, orders.id))
    .leftJoin(employees, eq(employees.id, orders.cancelledBy))
    .where(inShop(shopId, id));
  return row;
}

export const listItems = (db: Executor, orderIds: string[]) =>
  db
    .select({
      orderId: orderItems.orderId,
      name: orderItems.itemName,
      unit: orderItems.unit,
      quantity: orderItems.quantity,
      unitPrice: orderItems.unitPrice,
      subtotal: orderItems.subtotal,
    })
    .from(orderItems)
    .where(inArray(orderItems.orderId, orderIds))
    .orderBy(asc(orderItems.unit), asc(orderItems.itemName));

/** What was ordered, by the ids the phone sent. */
export const listItemQuantities = (db: Executor, orderId: string) =>
  db
    .select({
      id: sql<string>`coalesce(${orderItems.serviceId}, ${orderItems.packageId})`,
      quantity: orderItems.quantity,
    })
    .from(orderItems)
    .where(eq(orderItems.orderId, orderId));

export async function findReadyTimes(db: Executor, orderIds: string[]) {
  const rows = await db
    .select({ orderId: orderStatusEvents.orderId, at: max(orderStatusEvents.occurredAt) })
    .from(orderStatusEvents)
    .where(and(inArray(orderStatusEvents.orderId, orderIds), eq(orderStatusEvents.status, "ready")))
    .groupBy(orderStatusEvents.orderId);
  return new Map(rows.map((row) => [row.orderId, row.at]));
}

export const listEvents = (db: Executor, orderId: string) =>
  db
    .select({
      status: orderStatusEvents.status,
      occurredAt: orderStatusEvents.occurredAt,
      by: employees.name,
    })
    .from(orderStatusEvents)
    .innerJoin(employees, eq(employees.id, orderStatusEvents.changedBy))
    .where(eq(orderStatusEvents.orderId, orderId))
    .orderBy(asc(orderStatusEvents.id));

export async function countPerShelf(db: Executor, shopId: string) {
  const rows = await db
    .select({ shelf: orders.shelf, total: count() })
    .from(orders)
    .where(and(eq(orders.shopId, shopId), eq(orders.status, "ready"), isNull(orders.cancelledAt)))
    .groupBy(orders.shelf);
  return new Map(rows.map((row) => [row.shelf, row.total]));
}

/** Makes a second request with the same id wait for the first one to finish. */
export async function lockNewId(tx: Executor, id: string) {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${id}, 0))`);
}

/** The counter row stays locked until the transaction ends, so no two orders share a number. */
export async function takeDailyNumber(tx: Executor, shopId: string, orderDate: Day) {
  const [row] = await tx
    .insert(dailyOrderCounters)
    .values({ shopId, orderDate, lastNumber: 1 })
    .onConflictDoUpdate({
      target: [dailyOrderCounters.shopId, dailyOrderCounters.orderDate],
      set: { lastNumber: sql`${dailyOrderCounters.lastNumber} + 1` },
    })
    .returning({ number: dailyOrderCounters.lastNumber });
  if (!row) throw new Error("Order counter returned no row");
  return row.number;
}

export async function insertOrder(
  tx: Executor,
  order: typeof orders.$inferInsert & { status: OrderStatus },
  items: Omit<typeof orderItems.$inferInsert, "orderId" | "shopId">[],
) {
  const { shopId } = order;
  await tx.insert(orders).values(order);
  await tx
    .insert(orderStatusEvents)
    .values({ shopId, orderId: order.id, status: order.status, changedBy: order.createdBy });
  return tx
    .insert(orderItems)
    .values(items.map((item) => ({ ...item, shopId, orderId: order.id })))
    .returning({
      id: orderItems.id,
      packageId: orderItems.packageId,
      quantity: orderItems.quantity,
    });
}

/** Locks the row until the transaction ends. */
export async function lockById(tx: Executor, shopId: string, id: string) {
  const [row] = await tx.select().from(orders).where(inShop(shopId, id)).for("update");
  return row;
}

export async function saveStatus(
  tx: Executor,
  input: { shopId: string; id: string; status: OrderStatus; shelf?: string; changedBy: string },
) {
  await tx
    .update(orders)
    .set({
      status: input.status,
      ...(input.shelf ? { shelf: input.shelf } : {}),
      ...(input.status === "completed" ? { completedAt: new Date() } : {}),
    })
    .where(eq(orders.id, input.id));
  await tx.insert(orderStatusEvents).values({
    shopId: input.shopId,
    orderId: input.id,
    status: input.status,
    changedBy: input.changedBy,
  });
}

export async function updateOrder(
  tx: Executor,
  id: string,
  values: Partial<
    Pick<typeof orders.$inferInsert, "holdReason" | "cancelledAt" | "cancelReason" | "cancelledBy">
  >,
) {
  await tx.update(orders).set(values).where(eq(orders.id, id));
}

export async function findByTrackingCode(db: Executor, code: string) {
  const [row] = await db
    .select({
      id: orders.id,
      shopId: orders.shopId,
      customerId: orders.customerId,
      orderDate: orders.orderDate,
      dailyNumber: orders.dailyNumber,
      status: orders.status,
      dueAt: orders.dueAt,
      total: orderBalances.total,
      paid: orderBalances.paid,
      balanceDue: orderBalances.balanceDue,
      hasLaundry: sql<boolean>`exists (select 1 from ${orderItems}
        where ${orderItems.orderId} = ${orders.id} and ${orderItems.serviceId} is not null)`,
    })
    .from(orders)
    .innerJoin(orderBalances, eq(orderBalances.orderId, orders.id))
    .where(and(eq(orders.trackingCode, code), isNull(orders.cancelledAt)));
  return row;
}

export async function listNumbers(db: Executor, ids: string[]) {
  if (ids.length === 0) return [];
  return db
    .select({ id: orders.id, orderDate: orders.orderDate, dailyNumber: orders.dailyNumber })
    .from(orders)
    .where(inArray(orders.id, ids));
}

export async function countRunning(db: Executor, shopIds: string[], now: Date) {
  if (shopIds.length === 0) return [];
  return db
    .select({
      shopId: orders.shopId,
      running: sql<number>`count(*)::integer`,
      late: sql<number>`count(*) filter (where ${orders.status} <> 'ready' and ${lt(orders.dueAt, now)})::integer`,
    })
    .from(orders)
    .where(
      and(
        inArray(orders.shopId, shopIds),
        ne(orders.status, "completed"),
        isNull(orders.cancelledAt),
      ),
    )
    .groupBy(orders.shopId);
}
