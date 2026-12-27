import "server-only";
import { findServices } from "@/modules/catalog";
import { authorize, type Employee } from "@/modules/identity";
import {
  findOpenVoucher,
  listOwnedPackages,
  listPublicOffers,
  listPurchases,
} from "@/modules/promotions";
import { getShop } from "@/modules/shop";
import { db, type Executor, inTransaction } from "@/server/db/client";
import { AppError } from "@/shared/lib/app-error";
import { dayOf } from "@/shared/lib/dates";
import { formatLongDate, formatRupiah } from "@/shared/lib/format";
import type { CreateCustomerInput, ListCustomersInput, UpdateCustomerInput } from "./contract";
import {
  canRemind,
  daysAway,
  lapsedSince,
  packageOffer,
  promotionOffer,
  reminderMessage,
} from "./domain";
import * as repository from "./repository";

export async function searchCustomers(actor: Employee, query: string) {
  authorize(actor, "orders:create");
  return repository.search(db(), query.trim(), 10);
}

export async function createCustomer(actor: Employee, input: CreateCustomerInput) {
  authorize(actor, "orders:create");
  return inTransaction(actor.id, async (tx) => {
    const created = await repository.insert(tx, input);
    if (created) return created;
    const existing = await repository.findByWhatsapp(tx, input.whatsapp);
    // The same form sent twice.
    if (existing?.name === input.name) return existing;
    throw new AppError(
      "CONFLICT",
      `Nomor ini sudah terdaftar atas nama ${existing?.name ?? "pelanggan lain"}. Cari dan pilih dari daftar.`,
    );
  });
}

const LIST_LIMIT = 100;

export async function listCustomers(actor: Employee, input: ListCustomersInput) {
  authorize(actor, "customers:manage");
  const now = new Date();
  const [{ timeZone }, rows] = await Promise.all([
    getShop(),
    repository.list(db(), {
      query: input.query,
      show: input.show,
      lapsedSince: lapsedSince(now, input.lapsedDays),
      now,
      limit: LIST_LIMIT + 1,
    }),
  ]);
  return {
    timeZone,
    hasMore: rows.length > LIST_LIMIT,
    items: rows
      .slice(0, LIST_LIMIT)
      .map(({ remaining, expiresAt, lastWashAt, remindedAt, ...row }) => ({
        ...row,
        daysAway: daysAway(lastWashAt, now, timeZone),
        remindedAt: remindedAt?.toISOString() ?? null,
        quota:
          remaining && expiresAt
            ? { remaining: Number(remaining), expiresAt: new Date(expiresAt).toISOString() }
            : null,
      })),
  };
}

export async function getCustomerDetail(actor: Employee, id: string) {
  authorize(actor, "customers:manage");
  const now = new Date();
  const [customer, { timeZone }, packages] = await Promise.all([
    findActivity(db(), id),
    getShop(),
    listPurchases(id),
  ]);
  return {
    ...describeActivity(customer, now, timeZone),
    timeZone,
    canRemind: canRemind(customer, now),
    packages,
  };
}

async function findActivity(executor: Executor, id: string) {
  const customer = await repository.findActivity(executor, id);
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
  remindedAt: row.remindedAt?.toISOString() ?? null,
});

const NOT_LAPSED = "Pelanggan ini belum lama tidak mencuci, atau cuciannya masih di toko.";

/** The messages to choose from. The cashier sends one by hand in WhatsApp. */
export async function getReminder(actor: Employee, id: string) {
  authorize(actor, "customers:manage");
  const now = new Date();
  const [customer, shop] = await Promise.all([findActivity(db(), id), getShop()]);
  if (!canRemind(customer, now)) throw new AppError("RULE_VIOLATION", NOT_LAPSED);
  const { timeZone } = shop;
  const [offers, owned, voucher, services] = await Promise.all([
    listPublicOffers(timeZone),
    listOwnedPackages(id),
    findOpenVoucher(id),
    findServices(db()),
  ]);
  const facts = {
    name: customer.name,
    shopName: shop.name,
    openingHours: shop.openingHours,
    hasWashed: customer.lastWashAt !== null,
    packages: owned.map((row) => ({
      remaining: row.remaining,
      expiresOn: dayOf(row.expiresAt, timeZone),
    })),
    voucher: voucher
      ? { amount: voucher.amount, expiresOn: dayOf(voucher.expiresAt, timeZone) }
      : null,
  };
  return {
    ...describeActivity(customer, now, timeZone),
    timeZone,
    options: [
      {
        id: "plain",
        label: "Ingatkan saja",
        detail: owned.length > 0 || voucher ? "Dengan sisa paket atau diskonnya" : "Tanpa promo",
        message: reminderMessage(facts, null),
      },
      ...offers.promotions.map((row) => ({
        id: row.id,
        label: `${row.name} ${row.reward}`,
        detail: row.endsOn ? `Sampai ${formatLongDate(row.endsOn)}` : "Tanpa batas waktu",
        message: reminderMessage(
          facts,
          promotionOffer({
            ...row,
            serviceName: services.find((service) => service.id === row.serviceId)?.name ?? null,
          }),
        ),
      })),
      ...offers.packages.map((row) => ({
        id: row.id,
        label: row.name,
        detail: `${formatRupiah(row.price)}${row.saving > 0 ? `, hemat ${formatRupiah(row.saving)}` : ""}`,
        message: reminderMessage(facts, packageOffer(row)),
      })),
    ],
  };
}

/** Recorded when WhatsApp is opened. Whether the message was sent is not known. */
export async function markReminded(actor: Employee, id: string) {
  authorize(actor, "customers:manage");
  await inTransaction(actor.id, async (tx) => {
    const now = new Date();
    if (!canRemind(await findActivity(tx, id), now))
      throw new AppError("RULE_VIOLATION", NOT_LAPSED);
    await repository.markReminded(tx, id, now);
  });
}

/** Packages, discounts, and orders stay with the customer when the number changes. */
export async function updateCustomer(actor: Employee, input: UpdateCustomerInput) {
  authorize(actor, "customers:manage");
  return inTransaction(actor.id, async (tx) => {
    const other = await repository.findByWhatsapp(tx, input.whatsapp);
    if (other && other.id !== input.id)
      throw new AppError("CONFLICT", `Nomor ini sudah terdaftar atas nama ${other.name}.`);
    const updated = await repository.update(tx, input);
    if (!updated) throw new AppError("NOT_FOUND", "Pelanggan tidak ditemukan.");
    return updated;
  });
}

/** For other modules. */
export async function getCustomer(executor: Executor, id: string) {
  const customer = await repository.findById(executor, id);
  if (!customer) throw new AppError("NOT_FOUND", "Pelanggan tidak ditemukan. Pilih lagi.");
  return customer;
}
