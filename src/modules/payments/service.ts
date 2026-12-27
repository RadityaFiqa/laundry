import "server-only";
import { authorize, recordActivity, type ShopActor } from "@/modules/identity";
import { db, type Executor, inTransaction, type Transaction } from "@/server/db/client";
import { AppError } from "@/shared/lib/app-error";
import { formatRupiah } from "@/shared/lib/format";
import type { PaymentInput } from "./contract";
import * as repository from "./repository";

/**
 * For the orders module and `receivePayment`. The caller holds the lock on the order.
 * Returns false when this payment was already stored.
 */
export async function recordPayment(
  tx: Transaction,
  actor: ShopActor,
  orderId: string,
  input: PaymentInput,
) {
  const existing = await repository.findById(tx, actor.shopId, input.id);
  if (existing) {
    if (existing.orderId !== orderId || existing.amount !== input.amount)
      throw new AppError("CONFLICT", "Pembayaran ini sudah tercatat. Muat ulang halamannya.");
    return false;
  }
  const balance = await repository.balanceOf(tx, orderId);
  if (balance <= 0) throw new AppError("RULE_VIOLATION", "Nota ini sudah lunas.");
  if (input.amount > balance)
    throw new AppError("RULE_VIOLATION", `Pembayaran melebihi sisa ${formatRupiah(balance)}.`);
  await repository.insert(tx, { ...input, shopId: actor.shopId, orderId, receivedBy: actor.id });
  await recordActivity(tx, actor, {
    action: "payment_received",
    subjectId: orderId,
    details: { amount: input.amount, method: input.method },
  });
  return true;
}

export async function receivePayment(actor: ShopActor, orderId: string, input: PaymentInput) {
  authorize(actor, "payments:receive");
  await inTransaction(actor.id, async (tx) => {
    const order = await repository.lockOrder(tx, actor.shopId, orderId);
    if (!order) throw new AppError("NOT_FOUND", "Pesanan tidak ditemukan.");
    if (order.cancelledAt) throw new AppError("RULE_VIOLATION", "Nota ini sudah dibatalkan.");
    await recordPayment(tx, actor, orderId, input);
  });
}

export async function voidPayment(actor: ShopActor, id: string, reason: string) {
  authorize(actor, "payments:void");
  await inTransaction(actor.id, async (tx) => {
    const payment = await repository.findById(tx, actor.shopId, id);
    if (!payment) throw new AppError("NOT_FOUND", "Pembayaran tidak ditemukan.");
    await repository.lockOrder(tx, actor.shopId, payment.orderId);
    if (payment.voidedAt) return;
    if (await repository.sellsPackage(tx, payment.orderId))
      throw new AppError(
        "RULE_VIOLATION",
        "Nota ini menjual paket. Batalkan notanya, bukan pembayarannya.",
      );
    await repository.voidPayments(tx, { id }, { voidedBy: actor.id, voidReason: reason });
    await recordActivity(tx, actor, {
      action: "payment_voided",
      subjectId: payment.orderId,
      details: { amount: payment.amount, method: payment.method },
    });
  });
}

/** For the orders module, when a whole order is cancelled. */
export const voidOrderPayments = (
  tx: Transaction,
  orderId: string,
  values: { voidedBy: string; voidReason: string },
) => repository.voidPayments(tx, { orderId }, values);

/** For the orders module. */
export const listOrderPayments = (orderId: string, executor: Executor = db()) =>
  repository.listByOrder(executor, orderId);
export const getBalance = (tx: Executor, orderId: string) => repository.balanceOf(tx, orderId);
