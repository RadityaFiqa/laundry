import "server-only";
import { and, desc, eq, isNull, sql } from "drizzle-orm";
import type { Executor } from "@/server/db/client";
import { customers, employees, feedback, orders } from "@/server/db/schema";
import { FOLLOW_UP_RATING, type SubmitFeedbackInput } from "./contract";

/** Returns nothing when this order already has feedback. */
export async function insert(
  db: Executor,
  row: Pick<SubmitFeedbackInput, "rating" | "topics" | "comment"> & {
    shopId: string;
    orderId: string;
  },
) {
  const [created] = await db
    .insert(feedback)
    .values(row)
    .onConflictDoNothing({ target: feedback.orderId })
    .returning({ id: feedback.id });
  return created;
}

export async function findByOrder(db: Executor, orderId: string) {
  const [row] = await db.select().from(feedback).where(eq(feedback.orderId, orderId));
  return row;
}

const needsFollowUp = sql`${feedback.rating} <= ${FOLLOW_UP_RATING} and ${feedback.resolvedAt} is null`;

export const list = (db: Executor, shopId: string, limit: number) =>
  db
    .select({
      id: feedback.id,
      orderId: feedback.orderId,
      orderDate: orders.orderDate,
      dailyNumber: orders.dailyNumber,
      customerName: customers.name,
      whatsapp: customers.whatsapp,
      rating: feedback.rating,
      topics: feedback.topics,
      comment: feedback.comment,
      submittedAt: feedback.submittedAt,
      resolvedAt: feedback.resolvedAt,
      resolvedBy: employees.name,
    })
    .from(feedback)
    .innerJoin(orders, eq(orders.id, feedback.orderId))
    .innerJoin(customers, eq(customers.id, orders.customerId))
    .leftJoin(employees, eq(employees.id, feedback.resolvedBy))
    .where(eq(feedback.shopId, shopId))
    .orderBy(desc(needsFollowUp), desc(feedback.submittedAt))
    .limit(limit);

export const countFollowUp = (db: Executor, shopId: string) =>
  db.$count(feedback, and(eq(feedback.shopId, shopId), needsFollowUp));

export async function resolve(db: Executor, shopId: string, id: string, resolvedBy: string) {
  await db
    .update(feedback)
    .set({ resolvedAt: new Date(), resolvedBy })
    .where(and(eq(feedback.shopId, shopId), eq(feedback.id, id), isNull(feedback.resolvedAt)));
}
