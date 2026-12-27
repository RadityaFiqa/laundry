import "server-only";
import { authorize, recordActivity, type ShopActor } from "@/modules/identity";
import { listCustomerPackages } from "@/modules/packages";
import { getShop } from "@/modules/shops";
import { db, type Executor, inTransaction } from "@/server/db/client";
import { AppError } from "@/shared/lib/app-error";
import { dayOf } from "@/shared/lib/dates";
import { formatOrderNumber } from "@/shared/lib/order-number";
import type { CreateCustomerInput, ListCustomersInput, UpdateCustomerInput } from "./contract";
import { assertCanErase, awayDays } from "./domain";
import * as repository from "./repository";

export async function searchCustomers(actor: ShopActor, query: string) {
  authorize(actor, "orders:create");
  return repository.search(db(), actor.shopId, query.trim(), 10);
}

export async function createCustomer(actor: ShopActor, input: CreateCustomerInput) {
  authorize(actor, "orders:create");
  return inTransaction(actor.id, async (tx) => {
    const created = await repository.insert(tx, actor.shopId, input);
    if (created) return created;
    const existing = await repository.findByWhatsapp(tx, actor.shopId, input.whatsapp);
    // The same form sent twice.
    if (existing?.name === input.name) return existing;
    throw new AppError(
      "CONFLICT",
      `Nomor ini sudah terdaftar atas nama ${existing?.name ?? "pelanggan lain"}. Cari dan pilih dari daftar.`,
    );
  });
}

const PAGE_SIZE = 30;

/** A part of the list at a time. */
export async function listCustomers(actor: ShopActor, { query, cursor }: ListCustomersInput) {
  authorize(actor, "customers:manage");
  const now = new Date();
  const { shopId, timeZone } = actor;
  const [rows, total, { inactiveAfterDays }] = await Promise.all([
    repository.list(db(), shopId, { query, now, offset: cursor, limit: PAGE_SIZE + 1 }),
    repository.countAll(db(), shopId, query),
    getShop(shopId),
  ]);
  const today = dayOf(now, timeZone);
  return {
    today,
    total,
    items: rows.slice(0, PAGE_SIZE).map(({ remaining, orderCount, ...row }) => ({
      ...row,
      orderCount: orderCount ?? 0,
      quota: remaining === null ? null : Number(remaining),
      awayDays: awayDays(row.lastVisitOn, today, inactiveAfterDays),
    })),
    nextCursor: rows.length > PAGE_SIZE ? cursor + PAGE_SIZE : null,
  };
}

const RECENT_ORDERS = 5;

export async function getCustomerDetail(actor: ShopActor, id: string) {
  authorize(actor, "customers:manage");
  const { timeZone } = actor;
  const customer = await repository.findDetail(db(), actor.shopId, id);
  if (!customer) throw new AppError("NOT_FOUND", "Pelanggan tidak ditemukan.");
  const [packages, recent] = await Promise.all([
    listCustomerPackages(id, timeZone),
    repository.listRecentOrders(db(), id, RECENT_ORDERS),
  ]);
  const { createdAt, orderCount, totalPaid, ...rest } = customer;
  return {
    ...rest,
    orderCount: orderCount ?? 0,
    totalPaid: totalPaid ?? 0,
    since: dayOf(createdAt, timeZone),
    timeZone,
    packages,
    recentOrders: recent.map(({ orderDate, dailyNumber, packageKilos, total, items, ...row }) => ({
      ...row,
      number: formatOrderNumber(orderDate, dailyNumber),
      total: total ?? 0,
      packageKilos: Number(packageKilos),
      items: items.map(({ name, unit, quantity }) => ({ name, unit, quantity: Number(quantity) })),
    })),
  };
}

/** Packages, discounts, and orders stay with the customer when the number changes. */
export async function updateCustomer(actor: ShopActor, input: UpdateCustomerInput) {
  authorize(actor, "customers:manage");
  return inTransaction(actor.id, async (tx) => {
    const other = await repository.findByWhatsapp(tx, actor.shopId, input.whatsapp);
    if (other && other.id !== input.id)
      throw new AppError("CONFLICT", `Nomor ini sudah terdaftar atas nama ${other.name}.`);
    const updated = await repository.update(tx, actor.shopId, input);
    if (!updated) throw new AppError("NOT_FOUND", "Pelanggan tidak ditemukan.");
    return updated;
  });
}

const ERASED_NAME = "Pelanggan dihapus";

/** Personal data goes, orders stay for the reports. This cannot be undone. */
export async function eraseCustomer(actor: ShopActor, id: string) {
  authorize(actor, "customers:erase");
  await inTransaction(actor.id, async (tx) => {
    if (!(await repository.lock(tx, actor.shopId, id)))
      throw new AppError("NOT_FOUND", "Pelanggan tidak ditemukan.");
    const now = new Date();
    assertCanErase(await repository.findObligations(tx, id, now));
    await repository.erase(tx, id, ERASED_NAME, now);
    await recordActivity(tx, actor, { action: "customer_erased", subjectId: id });
  });
}

/** The packages this customer can use now, shown as soon as they are chosen for an order. */
export async function listUsablePackages(actor: ShopActor, id: string) {
  authorize(actor, "orders:create");
  await getCustomer(db(), actor.shopId, id);
  const owned = await listCustomerPackages(id, actor.timeZone);
  return owned.filter((item) => item.state === "active");
}

/** For other modules. Inside a transaction, `share` keeps the customer from being erased meanwhile. */
export async function getCustomer(executor: Executor, shopId: string, id: string, share = false) {
  const customer = await repository.findById(executor, shopId, id, share);
  if (!customer) throw new AppError("NOT_FOUND", "Pelanggan tidak ditemukan. Pilih lagi.");
  return customer;
}
