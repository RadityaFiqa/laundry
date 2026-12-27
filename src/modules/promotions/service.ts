import "server-only";
import { findServices } from "@/modules/catalog";
import { authorize, type ShopActor } from "@/modules/identity";
import { db, type Executor, inTransaction, type Transaction } from "@/server/db/client";
import { AppError } from "@/shared/lib/app-error";
import { addDays, type Day, dayOf, instantAt } from "@/shared/lib/dates";
import { formatLongDate, formatQuantity, formatRupiah } from "@/shared/lib/format";
import { formatOrderNumber } from "@/shared/lib/order-number";
import type {
  BenefitInput,
  BenefitOption,
  Package,
  PackageInput,
  PackagePurchase,
  Promotion,
  PromotionInput,
} from "./contract";
import {
  type PricedLine,
  packageCover,
  packageSaving,
  promotionDiscount,
  promotionState,
  voucherDiscount,
} from "./domain";
import * as repository from "./repository";

type PromotionRow = Awaited<ReturnType<typeof repository.listPromotions>>[number];
type PackageRow = Awaited<ReturnType<typeof repository.listPackages>>[number];

const toPromotion = (
  { createdAt: _createdAt, updatedAt: _updatedAt, ...row }: PromotionRow,
  today: Day,
): Promotion => ({ ...row, state: promotionState(row, today) });

const toPackage = ({ servicePrice, quantity, ...row }: PackageRow): Package => ({
  ...row,
  quantity: Number(quantity),
  saving: packageSaving(servicePrice, Number(quantity), row.price),
});

const rewardOf = (rule: { percentOff: number | null; amountOff: number | null }) =>
  rule.percentOff ? `${rule.percentOff}%` : formatRupiah(rule.amountOff ?? 0);

// --- Owner: managing what is on offer

export async function getPromotionOverview(actor: ShopActor) {
  authorize(actor, "promotions:manage");
  const now = new Date();
  const { shopId, timeZone } = actor;
  const today = dayOf(now, timeZone);
  const [promotions, packages, owned] = await Promise.all([
    repository.listPromotions(db(), shopId),
    repository.listPackages(db(), shopId),
    repository.countOwnedPackages(db(), shopId, now),
  ]);
  return {
    today,
    promotions: promotions.map((row) => toPromotion(row, today)),
    packages: packages.map((row) => ({ ...toPackage(row), activeCount: owned.get(row.id) ?? 0 })),
  };
}

/** Only services of this branch can be discounted or sold in advance. */
async function requireService(tx: Executor, { shopId }: ShopActor, id: string) {
  if (!(await findServices(shopId, tx)).some((service) => service.id === id))
    throw new AppError("NOT_FOUND", "Layanan tidak ditemukan.");
}

export async function savePromotion(actor: ShopActor, id: string | null, input: PromotionInput) {
  authorize(actor, "promotions:manage");
  await inTransaction(actor.id, async (tx) => {
    if (input.serviceId) await requireService(tx, actor, input.serviceId);
    if (!id) await repository.insertPromotion(tx, actor.shopId, input);
    else if (!(await repository.updatePromotion(tx, actor.shopId, id, input)))
      throw new AppError("NOT_FOUND", "Diskon tidak ditemukan.");
  });
}

/** Packages already sold keep the kilos and expiry date they were sold with. */
export async function savePackage(actor: ShopActor, id: string | null, input: PackageInput) {
  authorize(actor, "promotions:manage");
  await inTransaction(actor.id, async (tx) => {
    await requireService(tx, actor, input.serviceId);
    if (!id) await repository.insertPackage(tx, actor.shopId, input);
    else if (!(await repository.updatePackage(tx, actor.shopId, id, input)))
      throw new AppError("NOT_FOUND", "Paket tidak ditemukan.");
  });
}

// --- Cashier: packages for sale and benefits for one order

export async function findPackages(shopId: string, executor: Executor = db()) {
  return (await repository.listPackages(executor, shopId)).map(toPackage);
}

export async function listPackagesForSale(actor: ShopActor) {
  authorize(actor, "orders:create");
  return (await findPackages(actor.shopId)).filter((item) => item.isActive);
}

/** For the orders module, which checks the role. Everything this customer could use right now. */
export async function listBenefits(input: {
  shopId: string;
  customerId: string;
  lines: PricedLine[];
  timeZone: string;
}): Promise<BenefitOption[]> {
  const now = new Date();
  const today = dayOf(now, input.timeZone);
  const [vouchers, owned, promotions] = await Promise.all([
    repository.listVouchers(db(), input.customerId, now),
    repository.listOwnedPackages(db(), input.customerId, now),
    repository.listPromotions(db(), input.shopId),
  ]);
  const until = (date: Date) => formatLongDate(dayOf(date, input.timeZone));
  return [
    ...vouchers.map((row) => ({
      kind: "voucher" as const,
      id: row.id,
      label: `Promo feedback ${formatRupiah(row.amount)}`,
      detail: `Berlaku sampai ${until(row.expiresAt)}`,
      ...voucherDiscount(row.amount, input.lines),
    })),
    ...owned.map((row) => {
      const remaining = Number(row.remaining);
      const { amount, blocked } = packageCover({ ...row, remaining }, input.lines);
      return {
        kind: "package" as const,
        id: row.id,
        label: row.name,
        detail: `Sisa ${formatQuantity(remaining, "kg")}, berlaku sampai ${until(row.expiresAt)}`,
        amount,
        blocked,
      };
    }),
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
  packageCovered: number;
  packageQuantity: number;
};

/** Works out one chosen benefit. Inside a transaction, a package is locked first. */
export async function priceBenefit(
  executor: Executor,
  input: {
    shopId: string;
    customerId: string;
    benefit: BenefitInput;
    lines: PricedLine[];
    timeZone: string;
    lock: boolean;
  },
): Promise<PricedBenefit> {
  const now = new Date();
  const { benefit, customerId, lines } = input;
  const gone = (what: string) =>
    new AppError("RULE_VIOLATION", `${what} Lepas lalu pilih yang lain.`);
  const refuse = (reason: string | null) => {
    if (reason) throw gone(reason);
  };
  if (benefit.kind === "package") {
    if (input.lock) await repository.lockOwnedPackage(executor, benefit.id);
    const row = await repository.findOwnedPackage(executor, benefit.id);
    if (!row || row.customerId !== customerId || row.expiresAt <= now)
      throw gone("Paket ini tidak berlaku.");
    const cover = packageCover({ ...row, remaining: Number(row.remaining) }, lines);
    refuse(cover.blocked);
    return {
      input: benefit,
      label: row.name,
      discountAmount: 0,
      packageCovered: cover.amount,
      packageQuantity: cover.quantity,
    };
  }
  const discount = { input: benefit, packageCovered: 0, packageQuantity: 0 };
  if (benefit.kind === "voucher") {
    const row = await repository.findVoucher(executor, benefit.id);
    if (!row || row.customerId !== customerId || row.redeemedOrderId || row.expiresAt <= now)
      throw gone("Promo feedback ini sudah dipakai atau kedaluwarsa.");
    const { amount, blocked } = voucherDiscount(row.amount, lines);
    refuse(blocked);
    return { ...discount, label: "Promo feedback", discountAmount: amount };
  }
  const row = await repository.findPromotion(executor, input.shopId, benefit.id);
  if (!row) throw gone("Diskon tidak ditemukan.");
  const { amount, blocked } = promotionDiscount(row, lines, dayOf(now, input.timeZone));
  refuse(blocked);
  return { ...discount, label: row.name, discountAmount: amount };
}

/** Uses up the benefit, in the transaction that stores the order. */
export async function applyBenefit(
  tx: Transaction,
  {
    shopId,
    benefit,
    customerId,
    orderId,
  }: { shopId: string; benefit: PricedBenefit; customerId: string; orderId: string },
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
      throw new AppError(
        "RULE_VIOLATION",
        "Promo feedback ini baru saja dipakai. Lepas dari nota.",
      );
  }
  if (kind === "package")
    await repository.insertPackageUsage(tx, {
      shopId,
      customerPackageId: id,
      orderId,
      quantity: String(benefit.packageQuantity),
      coveredAmount: benefit.packageCovered,
    });
}

export async function activatePackages(
  tx: Transaction,
  input: {
    shopId: string;
    customerId: string;
    timeZone: string;
    items: { orderItemId: string; packageId: string; count: number }[];
  },
) {
  const known = new Map(
    (await repository.listPackages(tx, input.shopId)).map((row) => [row.id, row]),
  );
  const today = dayOf(new Date(), input.timeZone);
  await repository.insertOwnedPackages(
    tx,
    input.items.map(({ orderItemId, packageId, count }) => {
      const sold = known.get(packageId);
      if (!sold) throw new AppError("NOT_FOUND", "Paket tidak ditemukan.");
      return {
        shopId: input.shopId,
        customerId: input.customerId,
        packageId,
        orderItemId,
        quantity: String(Number(sold.quantity) * count),
        expiresAt: instantAt(addDays(today, sold.validDays), "23:59", input.timeZone),
      };
    }),
  );
}

/** Undoes both sides when an order is cancelled. Kilos return by themselves, see the balance view. */
export async function releaseBenefits(tx: Transaction, orderId: string) {
  if (await repository.soldPackagesInUse(tx, orderId))
    throw new AppError(
      "RULE_VIOLATION",
      "Paket dari nota ini sudah dipakai mencuci. Batalkan nota pemakaiannya dulu.",
    );
  await repository.releaseVoucher(tx, orderId);
}

export async function describeOrderBenefit(orderId: string) {
  const row = await repository.describeOrderBenefit(db(), orderId);
  if (row?.packageName)
    return `${row.packageName}, ${formatQuantity(Number(row.packageQuantity), "kg")}`;
  if (row?.voucherId) return "Promo feedback";
  return row?.promotionName ?? null;
}

/** For the customers module, which checks the role. */
export async function listPurchases(customerId: string): Promise<PackagePurchase[]> {
  const now = new Date();
  const [purchases, usages] = await Promise.all([
    repository.listPurchases(db(), customerId),
    repository.listUsages(db(), customerId),
  ]);
  return purchases.map((row) => {
    const remaining = Number(row.remaining);
    return {
      ...row,
      quantity: Number(row.quantity),
      remaining,
      expiresAt: row.expiresAt.toISOString(),
      soldAt: row.soldAt.toISOString(),
      state: remaining <= 0 ? "empty" : row.expiresAt <= now ? "expired" : "active",
      usages: usages
        .filter((usage) => usage.customerPackageId === row.id)
        .map((usage) => ({
          orderId: usage.orderId,
          orderNumber: formatOrderNumber(usage.orderDate, usage.dailyNumber),
          quantity: Number(usage.quantity),
          usedAt: usage.usedAt.toISOString(),
        })),
    };
  });
}

// --- Public tracking page

export async function listOwnedPackages(customerId: string) {
  const rows = await repository.listOwnedPackages(db(), customerId, new Date());
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    remaining: Number(row.remaining),
    expiresAt: row.expiresAt,
  }));
}

export async function findOpenVoucher(customerId: string) {
  const [row] = await repository.listVouchers(db(), customerId, new Date());
  return row && { amount: row.amount, expiresAt: row.expiresAt };
}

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

// --- Feedback module

/** The feedback discount is given once per registered number, whatever happened to it since. */
export const hasReceivedVoucher = async (customerId: string) =>
  (await repository.countFeedbackVouchers(db(), customerId)) > 0;

export async function issueVoucher(
  tx: Transaction,
  input: {
    shopId: string;
    customerId: string;
    feedbackId: string;
    amount: number;
    validDays: number;
    timeZone: string;
  },
) {
  const today = dayOf(new Date(), input.timeZone);
  await repository.insertVoucher(tx, {
    shopId: input.shopId,
    customerId: input.customerId,
    feedbackId: input.feedbackId,
    amount: input.amount,
    expiresAt: instantAt(addDays(today, input.validDays), "23:59", input.timeZone),
  });
}

export const findVoucherByFeedback = (feedbackId: string) =>
  repository.findVoucherByFeedback(db(), feedbackId);
