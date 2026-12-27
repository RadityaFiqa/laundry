import "server-only";
import { and, asc, desc, eq, gt, isNotNull, isNull } from "drizzle-orm";
import type { Executor } from "@/server/db/client";
import { orders, promotions, vouchers } from "@/server/db/schema";
import type { PromotionInput } from "./contract";

export const listPromotions = (db: Executor, shopId: string) =>
  db
    .select()
    .from(promotions)
    .where(eq(promotions.shopId, shopId))
    .orderBy(desc(promotions.isActive), desc(promotions.startsOn));

export async function findPromotion(db: Executor, shopId: string, id: string) {
  const [row] = await db
    .select()
    .from(promotions)
    .where(and(eq(promotions.shopId, shopId), eq(promotions.id, id)));
  return row;
}

export async function insertPromotion(db: Executor, shopId: string, input: PromotionInput) {
  await db.insert(promotions).values({ ...input, shopId });
}

export async function updatePromotion(
  db: Executor,
  shopId: string,
  id: string,
  input: PromotionInput,
) {
  const rows = await db
    .update(promotions)
    .set(input)
    .where(and(eq(promotions.shopId, shopId), eq(promotions.id, id)))
    .returning();
  return rows.length === 1;
}

export const listVouchers = (db: Executor, customerId: string, now: Date) =>
  db
    .select()
    .from(vouchers)
    .where(
      and(
        eq(vouchers.customerId, customerId),
        isNull(vouchers.redeemedOrderId),
        gt(vouchers.expiresAt, now),
      ),
    )
    .orderBy(asc(vouchers.expiresAt));

export async function findVoucher(db: Executor, id: string) {
  const [row] = await db.select().from(vouchers).where(eq(vouchers.id, id));
  return row;
}

/** One statement: of several cashiers at once, exactly one gets it. */
export async function redeemVoucher(
  db: Executor,
  input: { id: string; customerId: string; orderId: string; now: Date },
) {
  const rows = await db
    .update(vouchers)
    .set({ redeemedOrderId: input.orderId, redeemedAt: input.now })
    .where(
      and(
        eq(vouchers.id, input.id),
        eq(vouchers.customerId, input.customerId),
        isNull(vouchers.redeemedOrderId),
        gt(vouchers.expiresAt, input.now),
      ),
    )
    .returning({ id: vouchers.id });
  return rows.length === 1;
}

export async function releaseVoucher(db: Executor, orderId: string) {
  await db
    .update(vouchers)
    .set({ redeemedOrderId: null, redeemedAt: null })
    .where(eq(vouchers.redeemedOrderId, orderId));
}

/** Does nothing for a customer who already received one, also when two arrive at once. */
export async function insertVoucher(db: Executor, row: typeof vouchers.$inferInsert) {
  await db.insert(vouchers).values(row).onConflictDoNothing();
}

export const countFeedbackVouchers = (db: Executor, customerId: string) =>
  db.$count(vouchers, and(eq(vouchers.customerId, customerId), isNotNull(vouchers.feedbackId)));

export async function findVoucherByFeedback(db: Executor, feedbackId: string) {
  const [row] = await db.select().from(vouchers).where(eq(vouchers.feedbackId, feedbackId));
  return row;
}

export async function findVoucherByReminder(db: Executor, reminderId: string) {
  const [row] = await db.select().from(vouchers).where(eq(vouchers.reminderId, reminderId));
  return row;
}

export async function describeOrderBenefit(db: Executor, orderId: string) {
  const [row] = await db
    .select({
      promotionName: promotions.name,
      voucherId: vouchers.id,
      feedbackId: vouchers.feedbackId,
    })
    .from(orders)
    .leftJoin(promotions, eq(promotions.id, orders.promotionId))
    .leftJoin(vouchers, eq(vouchers.redeemedOrderId, orders.id))
    .where(eq(orders.id, orderId));
  return row;
}
