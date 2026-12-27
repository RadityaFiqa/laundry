import "server-only";
import { authorize, type ShopActor } from "@/modules/identity";
import { listPurchases } from "@/modules/promotions";
import { db, type Executor, inTransaction } from "@/server/db/client";
import { AppError } from "@/shared/lib/app-error";
import type { CreateCustomerInput, ListCustomersInput, UpdateCustomerInput } from "./contract";
import { daysAway, lapsedSince } from "./domain";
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

const LIST_LIMIT = 100;

export async function listCustomers(actor: ShopActor, input: ListCustomersInput) {
  authorize(actor, "customers:manage");
  const now = new Date();
  const { shopId, timeZone } = actor;
  const rows = await repository.list(db(), shopId, {
    query: input.query,
    show: input.show,
    lapsedSince: lapsedSince(now, input.lapsedDays),
    now,
    limit: LIST_LIMIT + 1,
  });
  return {
    timeZone,
    hasMore: rows.length > LIST_LIMIT,
    items: rows.slice(0, LIST_LIMIT).map(({ remaining, expiresAt, lastWashAt, ...row }) => ({
      ...row,
      daysAway: daysAway(lastWashAt, now, timeZone),
      quota:
        remaining && expiresAt
          ? { remaining: Number(remaining), expiresAt: new Date(expiresAt).toISOString() }
          : null,
    })),
  };
}

export async function getCustomerDetail(actor: ShopActor, id: string) {
  authorize(actor, "customers:manage");
  const now = new Date();
  const { timeZone } = actor;
  const customer = await findActivity(db(), actor.shopId, id);
  const packages = await listPurchases(id);
  return {
    ...describeActivity(customer, now, timeZone),
    timeZone,
    packages,
  };
}

async function findActivity(executor: Executor, shopId: string, id: string) {
  const customer = await repository.findActivity(executor, shopId, id);
  if (!customer) throw new AppError("NOT_FOUND", "Pelanggan tidak ditemukan.");
  return customer;
}
const describeActivity = (
  row: Awaited<ReturnType<typeof findActivity>>,
  now: Date,
  timeZone: string,
) => ({
  id: row.id,
  name: row.name,
  whatsapp: row.whatsapp,
  daysAway: daysAway(row.lastWashAt, now, timeZone),
});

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

/** For other modules. */
export async function getCustomer(executor: Executor, shopId: string, id: string) {
  const customer = await repository.findById(executor, shopId, id);
  if (!customer) throw new AppError("NOT_FOUND", "Pelanggan tidak ditemukan. Pilih lagi.");
  return customer;
}
