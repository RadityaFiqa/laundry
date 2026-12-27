import "server-only";
import { authorize, type ShopActor } from "@/modules/identity";
import { findTrackedOrder } from "@/modules/orders";
import { findVoucherByFeedback, issueVoucher } from "@/modules/promotions";
import { getShop } from "@/modules/shops";
import { db, inTransaction } from "@/server/db/client";
import { AppError } from "@/shared/lib/app-error";
import { formatOrderNumber } from "@/shared/lib/order-number";
import { FOLLOW_UP_RATING, feedbackTopicSchema, type SubmitFeedbackInput } from "./contract";
import * as repository from "./repository";

/** Orders that only sold a package have no laundry to judge, and earn no discount. */
const canReceive = (order: { status: string; hasLaundry: boolean }) =>
  order.status === "completed" && order.hasLaundry;

/**
 * Public. Whoever has the customer's link may send feedback, once per order. The discount
 * comes once per registered number, is the same for any number of stars, and has nothing to do
 * with a Google review.
 */
export async function submitFeedback({ code, ...input }: SubmitFeedbackInput) {
  await inTransaction(null, async (tx) => {
    const order = await findTrackedOrder(code, tx);
    if (!order) throw new AppError("NOT_FOUND", "Nota tidak ditemukan.");
    if (!canReceive(order))
      throw new AppError("RULE_VIOLATION", "Feedback bisa diisi setelah cucian Anda terima.");
    const created = await repository.insert(tx, {
      shopId: order.shopId,
      orderId: order.id,
      rating: input.rating,
      topics: [...new Set(input.topics)],
      comment: input.comment,
    });
    if (!created) return;
    const shop = await getShop(order.shopId, tx);
    if (shop.feedbackVoucherEnabled && shop.feedbackVoucherAmount && shop.feedbackVoucherValidDays)
      await issueVoucher(tx, {
        shopId: order.shopId,
        customerId: order.customerId,
        source: { feedbackId: created.id },
        amount: shop.feedbackVoucherAmount,
        validDays: shop.feedbackVoucherValidDays,
        timeZone: shop.timeZone,
      });
  });
}

/** Public. Null for unknown codes. */
export async function getFeedbackPage(code: string) {
  const order = await findTrackedOrder(code);
  if (!order) return null;
  const [shop, sent] = await Promise.all([
    getShop(order.shopId),
    repository.findByOrder(db(), order.id),
  ]);
  const voucher = sent ? await findVoucherByFeedback(sent.id) : undefined;
  return {
    shopName: shop.publicName,
    number: formatOrderNumber(order.orderDate, order.dailyNumber),
    timeZone: shop.timeZone,
    canReceive: canReceive(order),
    googleReviewUrl: shop.googleReviewUrl,
    sent: sent && {
      comment: sent.comment,
      voucher: voucher && { amount: voucher.amount, expiresAt: voucher.expiresAt },
    },
  };
}

export async function getFeedbackInbox(actor: ShopActor) {
  authorize(actor, "feedback:manage");
  const rows = await repository.list(db(), actor.shopId, 200);
  return {
    timeZone: actor.timeZone,
    items: rows.map((row) => ({
      id: row.id,
      orderId: row.orderId,
      orderNumber: formatOrderNumber(row.orderDate, row.dailyNumber),
      customer: { name: row.customerName, whatsapp: row.whatsapp ?? "" },
      rating: row.rating,
      topics: feedbackTopicSchema.array().parse(row.topics),
      comment: row.comment,
      submittedAt: row.submittedAt.toISOString(),
      needsFollowUp: row.rating <= FOLLOW_UP_RATING && row.resolvedAt === null,
      resolvedBy: row.resolvedBy,
    })),
  };
}

export async function resolveFeedback(actor: ShopActor, id: string) {
  authorize(actor, "feedback:manage");
  await inTransaction(actor.id, (tx) => repository.resolve(tx, actor.shopId, id, actor.id));
}

/** For the reports module, which checks the role. */
export const countFollowUp = (shopId: string) => repository.countFollowUp(db(), shopId);
