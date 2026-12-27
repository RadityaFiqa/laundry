import "server-only";
import { and, asc, eq, isNotNull, isNull } from "drizzle-orm";
import type { Executor } from "@/server/db/client";
import { employees, orderBalances, orderItems, orders, payments } from "@/server/db/schema";
import type { PaymentInput } from "./contract";

export async function findById(db: Executor, shopId: string, id: string) {
  const [row] = await db
    .select()
    .from(payments)
    .where(and(eq(payments.shopId, shopId), eq(payments.id, id)));
  return row;
}

/** Every payment change takes this lock, so the balance cannot move while it is checked. */
export async function lockOrder(tx: Executor, shopId: string, orderId: string) {
  const [row] = await tx
    .select()
    .from(orders)
    .where(and(eq(orders.shopId, shopId), eq(orders.id, orderId)))
    .for("update");
  return row;
}

export async function balanceOf(db: Executor, orderId: string) {
  const [row] = await db
    .select({ balanceDue: orderBalances.balanceDue })
    .from(orderBalances)
    .where(eq(orderBalances.orderId, orderId));
  return row?.balanceDue ?? 0;
}

export async function insert(
  db: Executor,
  row: PaymentInput & { shopId: string; orderId: string; receivedBy: string },
) {
  await db.insert(payments).values(row);
}

export function listByOrder(db: Executor, orderId: string) {
  return db
    .select({
      id: payments.id,
      amount: payments.amount,
      method: payments.method,
      paidAt: payments.paidAt,
      receivedBy: employees.name,
      voidedAt: payments.voidedAt,
      voidReason: payments.voidReason,
    })
    .from(payments)
    .innerJoin(employees, eq(employees.id, payments.receivedBy))
    .where(eq(payments.orderId, orderId))
    .orderBy(asc(payments.paidAt));
}

export async function sellsPackage(db: Executor, orderId: string) {
  const count = await db.$count(
    orderItems,
    and(eq(orderItems.orderId, orderId), isNotNull(orderItems.packageId)),
  );
  return count > 0;
}

export async function voidPayments(
  db: Executor,
  by: { orderId: string } | { id: string },
  values: { voidedBy: string; voidReason: string },
) {
  await db
    .update(payments)
    .set({ ...values, voidedAt: new Date() })
    .where(
      and(
        "id" in by ? eq(payments.id, by.id) : eq(payments.orderId, by.orderId),
        isNull(payments.voidedAt),
      ),
    );
}
