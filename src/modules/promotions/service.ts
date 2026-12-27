import "server-only";
import { requireService } from "@/modules/catalog";
import { authorize, type ShopActor } from "@/modules/identity";
import { findPackages, listPackagesWithHolders } from "@/modules/packages";
import { db, type Executor, inTransaction, type Transaction } from "@/server/db/client";
import { AppError } from "@/shared/lib/app-error";
import { addDays, type Day, dayOf, instantAt } from "@/shared/lib/dates";
import { formatLongDate, formatRupiah } from "@/shared/lib/format";
import type { BenefitInput, BenefitOption, Promotion, PromotionInput } from "./contract";
import { type PricedLine, promotionDiscount, promotionState, voucherDiscount } from "./domain";
import * as repository from "./repository";

type PromotionRow = Awaited<ReturnType<typeof repository.listPromotions>>[number];

const toPromotion = (
  { createdAt: _createdAt, updatedAt: _updatedAt, ...row }: PromotionRow,
  today: Day,
): Promotion => ({ ...row, state: promotionState(row, today) });

const rewardOf = (rule: { percentOff: number | null; amountOff: number | null }) =>
  rule.percentOff ? `${rule.percentOff}%` : formatRupiah(rule.amountOff ?? 0);

/** A voucher comes from a feedback or from a reminder. */
const voucherName = ({ feedbackId }: { feedbackId: string | null }) =>
  feedbackId ? "Promo feedback" : "Promo pengingat";

// --- Owner: managing what is on offer

export async function getPromotionOverview(actor: ShopActor) {
  authorize(actor, "promotions:manage");
  const { shopId, timeZone } = actor;
  const today = dayOf(new Date(), timeZone);
  const [promotions, packages] = await Promise.all([
    repository.listPromotions(db(), shopId),
    listPackagesWithHolders(shopId),
  ]);
  return {
    today,
    promotions: promotions.map((row) => toPromotion(row, today)),
    packages,
  };
}

export async function savePromotion(actor: ShopActor, id: string | null, input: PromotionInput) {
  authorize(actor, "promotions:manage");
  await inTransaction(actor.id, async (tx) => {
    if (input.serviceId) await requireService(tx, actor.shopId, input.serviceId);
    if (!id) await repository.insertPromotion(tx, actor.shopId, input);
    else if (!(await repository.updatePromotion(tx, actor.shopId, id, input)))
      throw new AppError("NOT_FOUND", "Diskon tidak ditemukan.");
  });
}

// --- Cashier: discounts for one order

/** For the orders module, which checks the role. Everything this customer could use right now. */
export async function listBenefits(input: {
  shopId: string;
  customerId: string;
  lines: PricedLine[];
  timeZone: string;
}): Promise<BenefitOption[]> {
  const now = new Date();
  const today = dayOf(now, input.timeZone);
  const [vouchers, promotions] = await Promise.all([
    repository.listVouchers(db(), input.customerId, now),
    repository.listPromotions(db(), input.shopId),
  ]);
  const until = (date: Date) => formatLongDate(dayOf(date, input.timeZone));
  return [
    ...vouchers.map((row) => ({
      kind: "voucher" as const,
      id: row.id,
      label: `${voucherName(row)} ${formatRupiah(row.amount)}`,
      detail: `Berlaku sampai ${until(row.expiresAt)}`,
      ...voucherDiscount(row.amount, input.lines),
    })),
    ...promotions
      .filter((row) => promotionState(row, today) === "running")
      .map((row) => ({
        kind: "promotion" as const,
        id: row.id,
        label: `${row.name} ${rewardOf(row)}`,
        detail: row.endsOn ? `Berlaku sampai ${formatLongDate(row.endsOn)}` : "Tanpa batas waktu",
        ...promotionDiscount(row, input.lines, today),
      })),
  ];
}

export type PricedBenefit = {
  input: BenefitInput;
  label: string;
  discountAmount: number;
};

/** Works out one chosen benefit. */
export async function priceBenefit(
  executor: Executor,
  input: {
    shopId: string;
    customerId: string;
    benefit: BenefitInput;
    lines: PricedLine[];
    timeZone: string;
  },
): Promise<PricedBenefit> {
  const now = new Date();
  const { benefit, customerId, lines } = input;
  const gone = (what: string) =>
    new AppError("RULE_VIOLATION", `${what} Lepas lalu pilih yang lain.`);
  const refuse = (reason: string | null) => {
    if (reason) throw gone(reason);
  };
  if (benefit.kind === "voucher") {
    const row = await repository.findVoucher(executor, benefit.id);
    if (!row || row.customerId !== customerId || row.redeemedOrderId || row.expiresAt <= now)
      throw gone("Diskon ini sudah dipakai atau kedaluwarsa.");
    const { amount, blocked } = voucherDiscount(row.amount, lines);
    refuse(blocked);
    return { input: benefit, label: voucherName(row), discountAmount: amount };
  }
  const row = await repository.findPromotion(executor, input.shopId, benefit.id);
  if (!row) throw gone("Diskon tidak ditemukan.");
  const { amount, blocked } = promotionDiscount(row, lines, dayOf(now, input.timeZone));
  refuse(blocked);
  return { input: benefit, label: row.name, discountAmount: amount };
}

/** Uses up the benefit, in the transaction that stores the order. */
export async function applyBenefit(
  tx: Transaction,
  { benefit, customerId, orderId }: { benefit: PricedBenefit; customerId: string; orderId: string },
) {
  const { kind, id } = benefit.input;
  if (kind === "voucher") {
    const redeemed = await repository.redeemVoucher(tx, {
      id,
      customerId,
      orderId,
      now: new Date(),
    });
    if (!redeemed)
      throw new AppError("RULE_VIOLATION", "Diskon ini baru saja dipakai. Lepas dari nota.");
  }
}

/** Gives the voucher back when an order is cancelled. */
export async function releaseBenefits(tx: Transaction, orderId: string) {
  await repository.releaseVoucher(tx, orderId);
}

export async function describeOrderBenefit(orderId: string) {
  const row = await repository.describeOrderBenefit(db(), orderId);
  if (row?.voucherId) return voucherName(row);
  return row?.promotionName ?? null;
}

// --- Public tracking page

export async function listPublicOffers(shopId: string, timeZone: string) {
  const today = dayOf(new Date(), timeZone);
  const [promotions, packages] = await Promise.all([
    repository.listPromotions(db(), shopId),
    findPackages(shopId),
  ]);
  return {
    promotions: promotions
      .map((row) => toPromotion(row, today))
      .filter((row) => row.showOnTracking && row.state === "running")
      .map((row) => ({ ...row, reward: rewardOf(row) })),
    packages: packages.filter((row) => row.isActive && row.showOnTracking),
  };
}

// --- Feedback and reminders

/** The feedback discount is given once per registered number, whatever happened to it since. */
export const hasReceivedVoucher = async (customerId: string) =>
  (await repository.countFeedbackVouchers(db(), customerId)) > 0;

export async function issueVoucher(
  tx: Transaction,
  input: {
    shopId: string;
    customerId: string;
    source: { feedbackId: string } | { reminderId: string };
    amount: number;
    validDays: number;
    timeZone: string;
  },
) {
  const today = dayOf(new Date(), input.timeZone);
  await repository.insertVoucher(tx, {
    shopId: input.shopId,
    customerId: input.customerId,
    ...input.source,
    amount: input.amount,
    expiresAt: instantAt(addDays(today, input.validDays), "23:59", input.timeZone),
  });
}

export const findVoucherByFeedback = (feedbackId: string) =>
  repository.findVoucherByFeedback(db(), feedbackId);

export const findVoucherByReminder = (reminderId: string, executor: Executor) =>
  repository.findVoucherByReminder(executor, reminderId);
