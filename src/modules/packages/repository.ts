import "server-only";
import { and, asc, count, desc, eq, gt, inArray, isNull, ne, type SQL } from "drizzle-orm";
import type { Executor } from "@/server/db/client";
import {
  customerPackageBalances,
  customerPackages,
  customers,
  orderItems,
  orders,
  packages,
  packageUsages,
  services,
  shopServices,
} from "@/server/db/schema";
import type { PackageInput } from "./contract";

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

/** What customers bought. Cancelled sales are left out by the balance view. */
const owned = (db: Executor, ...conditions: (SQL | undefined)[]) =>
  db
    .select({
      id: customerPackages.id,
      customerId: customerPackages.customerId,
      customerName: customers.name,
      whatsapp: customers.whatsapp,
      name: packages.name,
      serviceId: packages.serviceId,
      serviceName: services.name,
      quantity: customerPackages.quantity,
      remaining: customerPackageBalances.remaining,
      expiresAt: customerPackages.expiresAt,
      price: orderItems.subtotal,
      orderId: orders.id,
      orderDate: orders.orderDate,
      dailyNumber: orders.dailyNumber,
    })
    .from(customerPackages)
    .innerJoin(packages, eq(packages.id, customerPackages.packageId))
    .innerJoin(services, eq(services.id, packages.serviceId))
    .innerJoin(customers, eq(customers.id, customerPackages.customerId))
    .innerJoin(orderItems, eq(orderItems.id, customerPackages.orderItemId))
    .innerJoin(orders, eq(orders.id, orderItems.orderId))
    .innerJoin(
      customerPackageBalances,
      eq(customerPackageBalances.customerPackageId, customerPackages.id),
    )
    .where(and(...conditions));

const active = (now: Date) =>
  and(gt(customerPackages.expiresAt, now), gt(customerPackageBalances.remaining, "0"));

/** The first to expire is on top. */
export const listActiveOf = (db: Executor, customerId: string, now: Date) =>
  owned(db, eq(customerPackages.customerId, customerId), active(now)).orderBy(
    asc(customerPackages.expiresAt),
    asc(customerPackages.id),
  );

/** Everything this customer bought, also what is used up or expired. */
export const listAllOf = (db: Executor, customerId: string) =>
  owned(db, eq(customerPackages.customerId, customerId)).orderBy(
    asc(customerPackages.expiresAt),
    asc(customerPackages.id),
  );

export const listHolders = (db: Executor, shopId: string, now: Date) =>
  owned(db, eq(customerPackages.shopId, shopId), active(now)).orderBy(
    asc(customerPackages.expiresAt),
    asc(customers.name),
  );

export async function findOwned(db: Executor, shopId: string, id: string) {
  const [row] = await owned(db, eq(customerPackages.shopId, shopId), eq(customerPackages.id, id));
  return row;
}

/** Orders that used one package, or packages one order used. Cancelled orders returned the kilos. */
export const listUsages = (db: Executor, by: { ownedId: string } | { orderId: string }) =>
  db
    .select({
      ownedId: packageUsages.customerPackageId,
      name: packages.name,
      quantity: packageUsages.quantity,
      orderId: orders.id,
      orderDate: orders.orderDate,
      dailyNumber: orders.dailyNumber,
    })
    .from(packageUsages)
    .innerJoin(orders, eq(orders.id, packageUsages.orderId))
    .innerJoin(customerPackages, eq(customerPackages.id, packageUsages.customerPackageId))
    .innerJoin(packages, eq(packages.id, customerPackages.packageId))
    .where(
      "ownedId" in by
        ? and(eq(packageUsages.customerPackageId, by.ownedId), isNull(orders.cancelledAt))
        : eq(packageUsages.orderId, by.orderId),
    )
    .orderBy(desc(orders.receivedAt), asc(packages.name));

/** Taken before the balances are read, so two orders cannot spend the same kilos. */
export async function lockAllOf(tx: Executor, customerId: string) {
  await tx
    .select({ id: customerPackages.id })
    .from(customerPackages)
    .where(eq(customerPackages.customerId, customerId))
    .orderBy(asc(customerPackages.id))
    .for("update");
}

export async function insertUsages(db: Executor, rows: (typeof packageUsages.$inferInsert)[]) {
  if (rows.length > 0) await db.insert(packageUsages).values(rows);
}

export async function insertOwned(db: Executor, rows: (typeof customerPackages.$inferInsert)[]) {
  if (rows.length === 0) return [];
  return db
    .insert(customerPackages)
    .values(rows)
    .returning({ id: customerPackages.id, packageId: customerPackages.packageId });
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
