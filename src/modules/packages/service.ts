import "server-only";
import { requireService } from "@/modules/catalog";
import { authorize, type ShopActor } from "@/modules/identity";
import { getShop } from "@/modules/shops";
import { db, type Executor, inTransaction, type Transaction } from "@/server/db/client";
import { AppError } from "@/shared/lib/app-error";
import { addDays, type Day, dayOf, instantAt } from "@/shared/lib/dates";
import { formatLongDate, formatQuantity } from "@/shared/lib/format";
import { formatOrderNumber } from "@/shared/lib/order-number";
import type { OwnedPackage, Package, PackageInput, PackagePlan } from "./contract";
import {
  type PackagesPlan,
  packageSaving,
  packageState,
  packageWarnings,
  planPackages,
} from "./domain";
import * as repository from "./repository";

// --- What the shop sells

export async function findPackages(shopId: string, executor: Executor = db()): Promise<Package[]> {
  const rows = await repository.listPackages(executor, shopId);
  return rows.map(({ servicePrice, quantity, ...row }) => ({
    ...row,
    quantity: Number(quantity),
    saving: packageSaving(servicePrice, Number(quantity), row.price),
  }));
}

/** For the promotions module, which checks the role. */
export async function listPackagesWithHolders(shopId: string) {
  const [packages, holders] = await Promise.all([
    findPackages(shopId),
    repository.countOwnedPackages(db(), shopId, new Date()),
  ]);
  return packages.map((item) => ({ ...item, activeCount: holders.get(item.id) ?? 0 }));
}

export async function listPackagesForSale(actor: ShopActor) {
  authorize(actor, "orders:create");
  const today = dayOf(new Date(), actor.timeZone);
  return (await findPackages(actor.shopId))
    .filter((item) => item.isActive)
    .map((item) => ({ ...item, validUntil: addDays(today, item.validDays) }));
}

/** Packages already sold keep the kilos and expiry date they were sold with. */
export async function savePackage(actor: ShopActor, id: string | null, input: PackageInput) {
  authorize(actor, "promotions:manage");
  await inTransaction(actor.id, async (tx) => {
    const service = await requireService(tx, actor.shopId, input.serviceId);
    if (service.unit !== "kg")
      throw new AppError("RULE_VIOLATION", "Paket hanya untuk layanan kiloan.");
    if (!id) await repository.insertPackage(tx, actor.shopId, input);
    else if (!(await repository.updatePackage(tx, actor.shopId, id, input)))
      throw new AppError("NOT_FOUND", "Paket tidak ditemukan.");
  });
}

// --- What customers own

type OwnedRow = Awaited<ReturnType<typeof repository.listActiveOf>>[number];

function toOwned(row: OwnedRow, timeZone: string, now: Date): OwnedPackage {
  const remaining = Number(row.remaining);
  return {
    id: row.id,
    name: row.name,
    serviceId: row.serviceId,
    serviceName: row.serviceName,
    quantity: Number(row.quantity),
    remaining,
    expiresOn: dayOf(row.expiresAt, timeZone),
    state: packageState(remaining, row.expiresAt, now),
  };
}

/** For the customers module, which checks the role. */
export async function listCustomerPackages(customerId: string, timeZone: string) {
  const now = new Date();
  const rows = await repository.listAllOf(db(), customerId);
  return rows.map((row) => toOwned(row, timeZone, now));
}

export async function listPackageHolders(actor: ShopActor) {
  authorize(actor, "customers:manage");
  const now = new Date();
  const today = dayOf(now, actor.timeZone);
  const rows = await repository.listHolders(db(), actor.shopId, now);
  const items = rows.map((row) => {
    const owned = toOwned(row, actor.timeZone, now);
    return {
      ...owned,
      customerId: row.customerId,
      customerName: row.customerName,
      ...packageWarnings(owned, today),
    };
  });
  const isUrgent = (item: (typeof items)[number]) => item.isLow || item.endsInDays !== null;
  return {
    activeCount: items.length,
    remaining: Math.round(items.reduce((sum, item) => sum + item.remaining * 10, 0)) / 10,
    // Both parts keep their order: what expires first is on top.
    items: [...items.filter(isUrgent), ...items.filter((item) => !isUrgent(item))],
  };
}

export async function getOwnedPackage(actor: ShopActor, id: string) {
  authorize(actor, "customers:manage");
  const [row, usages, shop] = await Promise.all([
    repository.findOwned(db(), actor.shopId, id),
    repository.listUsages(db(), { ownedId: id }),
    getShop(actor.shopId),
  ]);
  if (!row) throw new AppError("NOT_FOUND", "Paket tidak ditemukan.");
  const owned = toOwned(row, actor.timeZone, new Date());
  const refOf = (order: { orderId: string; orderDate: Day; dailyNumber: number }) => ({
    orderId: order.orderId,
    orderNumber: formatOrderNumber(order.orderDate, order.dailyNumber),
    day: order.orderDate,
  });
  const left = `sisa ${formatQuantity(owned.remaining, "kg")} dari ${formatQuantity(owned.quantity, "kg")}`;
  return {
    ...owned,
    customer: { id: row.customerId, name: row.customerName, whatsapp: row.whatsapp },
    sale: { ...refOf(row), price: row.price ?? 0 },
    usages: usages.map((usage) => ({ ...refOf(usage), quantity: Number(usage.quantity) })),
    message: `Halo ${row.customerName}, ${owned.name} Anda di ${shop.publicName} ${left} untuk ${owned.serviceName.toLowerCase()}, berlaku sampai ${formatLongDate(owned.expiresOn)}. Terima kasih!`,
  };
}

// --- Paying an order with kilos. For the orders module, which checks the role.

type OrderLine = Parameters<typeof planPackages>[0]["lines"][number] & {
  packageId: string | null;
};
const expiryOf = (item: Package, now: Date, timeZone: string) =>
  instantAt(addDays(dayOf(now, timeZone), item.validDays), "23:59", timeZone);

/** Works out which kilos pay for what. Inside a transaction, the packages are locked first. */
export async function planOrderPackages(
  executor: Executor,
  input: {
    shopId: string;
    customerId: string;
    lines: OrderLine[];
    timeZone: string;
    enabled: boolean;
    lock: boolean;
  },
): Promise<PackagesPlan & { details: PackagePlan[] }> {
  const { shopId, customerId, lines, timeZone, enabled } = input;
  if (input.lock) await repository.lockAllOf(executor, customerId);
  const now = new Date();
  const owned = await repository.listActiveOf(executor, customerId, now);
  const forSale = await findPackages(shopId, executor);
  const sold = lines.flatMap(({ packageId, quantity }) => {
    const item = forSale.find((row) => row.id === packageId);
    return item ? [{ item, count: quantity }] : [];
  });
  const plan = planPackages({
    lines,
    now,
    enabled,
    packages: [
      ...owned.map((row) => ({
        id: row.id,
        name: row.name,
        serviceId: row.serviceId,
        remainingKg: Number(row.remaining),
        expiresAt: row.expiresAt,
        isNew: false,
      })),
      // Not stored yet, so it goes by the id of what is sold.
      ...sold.map(({ item, count }) => ({
        id: item.id,
        name: item.name,
        serviceId: item.serviceId,
        remainingKg: item.quantity * count,
        expiresAt: expiryOf(item, now, timeZone),
        isNew: true,
      })),
    ],
  });
  return {
    ...plan,
    details: plan.plans.map(({ usages: _usages, expiresAt, shortage, ...row }) => ({
      ...row,
      expiresOn: dayOf(expiresAt, timeZone),
      shortage: shortage && {
        ...shortage,
        offers: forSale
          .filter(
            (item) =>
              item.isActive && item.serviceId === row.serviceId && item.quantity >= shortage.kilos,
          )
          .map(({ id, name, price, quantity }) => ({
            id,
            name,
            price,
            after: Math.round((quantity - shortage.kilos) * 10) / 10,
          })),
      },
    })),
  };
}

/** Hands over what was sold and writes down which kilos this order used. */
export async function storePackages(
  tx: Transaction,
  input: {
    shopId: string;
    customerId: string;
    orderId: string;
    timeZone: string;
    items: { orderItemId: string; packageId: string; count: number }[];
    plan: PackagesPlan;
  },
) {
  const { shopId, customerId, orderId } = input;
  const now = new Date();
  const forSale = new Map((await findPackages(shopId, tx)).map((item) => [item.id, item]));
  const activated = await repository.insertOwned(
    tx,
    input.items.map(({ orderItemId, packageId, count }) => {
      const item = forSale.get(packageId);
      if (!item) throw new AppError("NOT_FOUND", "Paket tidak ditemukan.");
      return {
        shopId,
        customerId,
        packageId,
        orderItemId,
        quantity: String((Math.round(item.quantity * 10) * count) / 10),
        expiresAt: expiryOf(item, now, input.timeZone),
      };
    }),
  );
  const ids = new Map(activated.map((row) => [row.packageId, row.id]));
  await repository.insertUsages(
    tx,
    input.plan.plans
      .flatMap((plan) => plan.usages)
      .map((usage) => ({
        shopId,
        orderId,
        customerPackageId: ids.get(usage.customerPackageId) ?? usage.customerPackageId,
        quantity: String(usage.quantityKg),
        coveredAmount: usage.coveredAmount,
      })),
  );
}

/** Kilos an order used return by themselves when it is cancelled, see the balance view. */
export async function assertSoldPackagesUnused(tx: Transaction, orderId: string) {
  if (await repository.soldPackagesInUse(tx, orderId))
    throw new AppError(
      "RULE_VIOLATION",
      "Paket dari nota ini sudah dipakai mencuci. Batalkan nota pemakaiannya dulu.",
    );
}

export async function listOrderUsages(orderId: string) {
  const rows = await repository.listUsages(db(), { orderId });
  return rows.map((row) => ({ name: row.name, quantity: Number(row.quantity) }));
}

/** What one order took, with everything the customer can still use. For the tracking page. */
export async function listOrderPackages(input: {
  orderId: string;
  customerId: string;
  timeZone: string;
}) {
  const [owned, usages] = await Promise.all([
    listCustomerPackages(input.customerId, input.timeZone),
    repository.listUsages(db(), { orderId: input.orderId }),
  ]);
  const usedHere = (id: string) =>
    Number(usages.find((usage) => usage.ownedId === id)?.quantity ?? 0);
  return owned
    .map((item) => ({ ...item, usedHere: usedHere(item.id) }))
    .filter((item) => item.state === "active" || item.usedHere > 0);
}
