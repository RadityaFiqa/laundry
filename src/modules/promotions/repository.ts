import "server-only";
import { and, asc, count, desc, eq, gt, inArray, isNotNull, isNull, ne, sql } from "drizzle-orm";
import type { Executor } from "@/server/db/client";
import {
  customerPackageBalances,
  customerPackages,
  orderItems,
  orders,
  packages,
  packageUsages,
  promotions,
  services,
  shopServices,
  vouchers,
} from "@/server/db/schema";
import type { PackageInput, PromotionInput } from "./contract";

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

export const listPackages = (db: Executor, shopId: string) =>
  db
    .select({
      id: packages.id,
      name: packages.name,
      serviceId: packages.serviceId,
      serviceName: services.name,
      servicePrice: shopServices.price,
      quantity: packages.quantity,
      price: packages.price,
      validDays: packages.validDays,
      isActive: packages.isActive,
      showOnTracking: packages.showOnTracking,
    })
    .from(packages)
    .innerJoin(services, eq(services.id, packages.serviceId))
    .innerJoin(
      shopServices,
      and(eq(shopServices.shopId, packages.shopId), eq(shopServices.serviceId, packages.serviceId)),
    )
    .where(eq(packages.shopId, shopId))
    .orderBy(desc(packages.isActive), asc(packages.price));

const packageRow = ({ quantity, ...input }: PackageInput) => ({
  ...input,
  quantity: String(quantity),
});

export async function insertPackage(db: Executor, shopId: string, input: PackageInput) {
  await db.insert(packages).values({ ...packageRow(input), shopId });
}

export async function updatePackage(db: Executor, shopId: string, id: string, input: PackageInput) {
  const rows = await db
    .update(packages)
    .set(packageRow(input))
    .where(and(eq(packages.shopId, shopId), eq(packages.id, id)))
    .returning({ id: packages.id });
  return rows.length === 1;
}

/** Packages customers still own, with kilos left. */
const owned = (db: Executor) =>
  db
    .select({
      id: customerPackages.id,
      customerId: customerPackages.customerId,
      packageId: customerPackages.packageId,
      name: packages.name,
      serviceId: packages.serviceId,
      expiresAt: customerPackages.expiresAt,
      remaining: customerPackageBalances.remaining,
    })
    .from(customerPackages)
    .innerJoin(packages, eq(packages.id, customerPackages.packageId))
    .innerJoin(
      customerPackageBalances,
      eq(customerPackageBalances.customerPackageId, customerPackages.id),
    );

export const listOwnedPackages = (db: Executor, customerId: string, now: Date) =>
  owned(db)
    .where(
      and(
        eq(customerPackages.customerId, customerId),
        gt(customerPackages.expiresAt, now),
        gt(customerPackageBalances.remaining, "0"),
      ),
    )
    .orderBy(asc(customerPackages.expiresAt));

/** Everything this customer bought, also what is used up or expired. Cancelled sales are left out. */
export const listPurchases = (db: Executor, customerId: string) =>
  db
    .select({
      id: customerPackages.id,
      name: packages.name,
      serviceName: services.name,
      quantity: customerPackages.quantity,
      remaining: customerPackageBalances.remaining,
      expiresAt: customerPackages.expiresAt,
      soldAt: customerPackages.createdAt,
      orderId: orderItems.orderId,
    })
    .from(customerPackages)
    .innerJoin(packages, eq(packages.id, customerPackages.packageId))
    .innerJoin(services, eq(services.id, packages.serviceId))
    .innerJoin(orderItems, eq(orderItems.id, customerPackages.orderItemId))
    .innerJoin(
      customerPackageBalances,
      eq(customerPackageBalances.customerPackageId, customerPackages.id),
    )
    .where(eq(customerPackages.customerId, customerId))
    .orderBy(desc(customerPackages.createdAt));

export const listUsages = (db: Executor, customerId: string) =>
  db
    .select({
      customerPackageId: packageUsages.customerPackageId,
      quantity: packageUsages.quantity,
      orderId: orders.id,
      orderDate: orders.orderDate,
      dailyNumber: orders.dailyNumber,
      usedAt: orders.receivedAt,
    })
    .from(packageUsages)
    .innerJoin(orders, eq(orders.id, packageUsages.orderId))
    .where(and(eq(orders.customerId, customerId), isNull(orders.cancelledAt)))
    .orderBy(desc(orders.receivedAt));

export async function countOwnedPackages(db: Executor, shopId: string, now: Date) {
  const rows = await db
    .select({ packageId: customerPackages.packageId, total: count() })
    .from(customerPackages)
    .innerJoin(
      customerPackageBalances,
      eq(customerPackageBalances.customerPackageId, customerPackages.id),
    )
    .where(
      and(
        eq(customerPackages.shopId, shopId),
        gt(customerPackages.expiresAt, now),
        gt(customerPackageBalances.remaining, "0"),
      ),
    )
    .groupBy(customerPackages.packageId);
  return new Map(rows.map((row) => [row.packageId, row.total]));
}

/** Taken before the balance is read, so two orders cannot spend the same kilos. */
export async function lockOwnedPackage(tx: Executor, id: string) {
  await tx
    .select({ id: customerPackages.id })
    .from(customerPackages)
    .where(eq(customerPackages.id, id))
    .for("update");
}

export async function findOwnedPackage(db: Executor, id: string) {
  const [row] = await owned(db).where(eq(customerPackages.id, id));
  return row;
}

export async function insertPackageUsage(db: Executor, row: typeof packageUsages.$inferInsert) {
  await db.insert(packageUsages).values(row);
}

export async function insertOwnedPackages(
  db: Executor,
  rows: (typeof customerPackages.$inferInsert)[],
) {
  if (rows.length > 0) await db.insert(customerPackages).values(rows);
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

/** Locks the packages this order sold and tells whether another live order already used one. */
export async function soldPackagesInUse(tx: Executor, orderId: string) {
  const sold = await tx
    .select({ id: customerPackages.id })
    .from(customerPackages)
    .where(
      inArray(
        customerPackages.orderItemId,
        tx.select({ id: orderItems.id }).from(orderItems).where(eq(orderItems.orderId, orderId)),
      ),
    )
    .for("update");
  if (sold.length === 0) return false;
  const [usage] = await tx
    .select({ total: count() })
    .from(packageUsages)
    .innerJoin(orders, eq(orders.id, packageUsages.orderId))
    .where(
      and(
        inArray(
          packageUsages.customerPackageId,
          sold.map((row) => row.id),
        ),
        isNull(orders.cancelledAt),
        ne(orders.id, orderId),
      ),
    );
  return (usage?.total ?? 0) > 0;
}

export async function describeOrderBenefit(db: Executor, orderId: string) {
  const [row] = await db
    .select({
      promotionName: promotions.name,
      voucherId: vouchers.id,
      packageName: packages.name,
      packageQuantity: sql<string | null>`${packageUsages.quantity}`,
    })
    .from(orders)
    .leftJoin(promotions, eq(promotions.id, orders.promotionId))
    .leftJoin(vouchers, eq(vouchers.redeemedOrderId, orders.id))
    .leftJoin(packageUsages, eq(packageUsages.orderId, orders.id))
    .leftJoin(customerPackages, eq(customerPackages.id, packageUsages.customerPackageId))
    .leftJoin(packages, eq(packages.id, customerPackages.packageId))
    .where(eq(orders.id, orderId));
  return row;
}
