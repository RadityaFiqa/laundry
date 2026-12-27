import { randomUUID } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { afterAll, beforeEach, expect, it } from "vitest";
import { eraseCustomer, getCustomerDetail, updateCustomer } from "@/modules/customers";
import type { ShopActor } from "@/modules/identity";
import { cancelOrder, createOrder, quoteOrder } from "@/modules/orders";
import {
  getReminderPreview,
  getReminderResults,
  listAwayCustomers,
  recordReminder,
} from "@/modules/reminders";
import { getShopSettings, updateReminderSettings } from "@/modules/shops";
import { closeDb, db } from "@/server/db/client";
import { customerReminders, customers, orders, vouchers } from "@/server/db/schema";
import { dayOf } from "@/shared/lib/dates";
import { cash, freshSeed, fulfilled, inShop, orderInput } from "./helpers";

let data: Awaited<ReturnType<typeof freshSeed>>;
let cashier: ShopActor;
let owner: ShopActor;
let customerId: string;

const settings = {
  inactiveAfterDays: 60,
  reminderCooldownDays: 30,
  reminderVoucherEnabled: true,
  reminderVoucherAmount: 10_000,
  reminderVoucherValidDays: 30,
  reminderMessage: null,
};
const ago = (days: number) => new Date(Date.now() - days * 86_400_000);
const refused = { code: "RULE_VIOLATION" };

/** Their only order, finished and collected this many days ago. */
async function lastSeen(id: string, days: number) {
  await db()
    .update(orders)
    .set({
      status: "completed",
      receivedAt: ago(days),
      completedAt: ago(days),
      orderDate: dayOf(ago(days), "Asia/Jakarta"),
      dailyNumber: sql`${orders.dailyNumber} + 100`,
    })
    .where(eq(orders.customerId, id));
}

beforeEach(async () => {
  data = await freshSeed();
  cashier = data.as.cashier;
  owner = data.as.owner;
  // Ibu Sari.
  customerId = data.orders[3]?.customerId ?? "";
  await lastSeen(customerId, 84);
  await updateReminderSettings(owner, settings);
});
afterAll(closeDb);

const away = async (days: number | null = null) =>
  (await listAwayCustomers(cashier, { days, cursor: 0 })).items.map((row) => row.name);
const remind = (changes: Partial<Parameters<typeof recordReminder>[1]> = {}, who = cashier) =>
  recordReminder(who, { id: randomUUID(), customerId, withDiscount: true, text: null, ...changes });

it("lists who has not washed for a while, and nobody with something running", async () => {
  expect(await listAwayCustomers(cashier, { days: null, cursor: 0 })).toMatchObject({
    days: 60,
    total: 1,
    leftToday: 20,
    items: [{ name: "Ibu Sari", awayDays: 84, waiting: null }],
  });
  expect(await away(90)).toEqual([]);

  // Someone who refuses.
  const { name, whatsapp } = await getCustomerDetail(cashier, customerId);
  const person = { id: customerId, name, whatsapp, notes: null };
  await updateCustomer(cashier, { ...person, acceptsReminders: false });
  expect(await away()).toEqual([]);
  await expect(remind()).rejects.toMatchObject(refused);
  await updateCustomer(cashier, { ...person, acceptsReminders: true });
  expect(await away()).toEqual(["Ibu Sari"]);

  // A package that still counts, although it was bought long ago.
  const sale = await createOrder(
    cashier,
    orderInput(data, {
      customerId,
      items: [{ kind: "package", id: data.pack.id, quantity: 1 }],
      expectedTotal: 140_000,
      payment: cash(140_000),
    }),
  );
  await db().update(orders).set({ orderDate: "2026-01-02" }).where(eq(orders.id, sale.id));
  expect(await away()).toEqual([]);
  await expect(remind()).rejects.toMatchObject(refused);
  await cancelOrder(owner, sale.id, "Batal");
  expect(await away()).toEqual(["Ibu Sari"]);

  // Laundry in the shop, also when it was brought long ago.
  const open = await createOrder(cashier, orderInput(data, { customerId }));
  await db().update(orders).set({ orderDate: "2026-01-02" }).where(eq(orders.id, open.id));
  expect(await away()).toEqual([]);
  await expect(remind()).rejects.toMatchObject(refused);
});

it("puts who came most often on top", async () => {
  const other = data.orders[2]?.customerId ?? "";
  await createOrder(cashier, orderInput(data, { customerId: other }));
  await db()
    .update(orders)
    .set({
      status: "completed",
      completedAt: ago(70),
      orderDate: dayOf(ago(70), "Asia/Jakarta"),
    })
    .where(eq(orders.customerId, other));
  const { items } = await listAwayCustomers(cashier, { days: 60, cursor: 0 });
  expect(items.map((row) => row.orderCount)).toEqual([2, 1]);
  // Who was just reminded goes to the end of the list.
  await remind({ customerId: other });
  const after = await listAwayCustomers(cashier, { days: 60, cursor: 0 });
  expect(after.items.map((row) => [row.id, row.waiting !== null])).toEqual([
    [customerId, false],
    [other, true],
  ]);
});

it("stores the reminder with its discount, once for the same tap", async () => {
  const preview = await getReminderPreview(cashier, customerId);
  expect(preview).toMatchObject({ usualService: "Cuci setrika", discount: 10_000 });
  expect(preview.messages.discount).toContain("Rp10.000");
  expect(preview.messages.plain).not.toContain("diskon");
  expect(preview.messages.plain).toContain("STOP");

  const id = randomUUID();
  const sent = await Promise.all([1, 2, 3].map(() => remind({ id })));
  expect(new Set(sent.map((row) => row.message))).toEqual(new Set([preview.messages.discount]));
  expect(await db().$count(customerReminders)).toBe(1);
  expect(await db().select().from(vouchers)).toMatchObject([
    { reminderId: id, feedbackId: null, amount: 10_000, customerId },
  ]);
  // The discount shows by itself on their next order, under its own name.
  const quote = await quoteOrder(cashier, orderInput(data, { customerId }));
  expect(quote.options[0]).toMatchObject({ kind: "voucher", label: "Promo pengingat Rp10.000" });
  const voucherId = quote.options[0]?.id ?? "";
  const order = await createOrder(
    cashier,
    orderInput(data, {
      customerId,
      benefit: { kind: "voucher", id: voucherId },
      expectedTotal: 14_000,
    }),
  );
  expect(order.benefit).toEqual({ label: "Promo pengingat", amount: 10_000 });
});

it("lets one of several cashiers remind the same person", async () => {
  const results = await Promise.allSettled(
    Array.from({ length: 6 }, (_, index) => remind({}, index % 2 ? cashier : owner)),
  );
  expect(fulfilled(results)).toBe(1);
  for (const row of results)
    if (row.status === "rejected") expect(row.reason).toMatchObject(refused);
  expect(await db().$count(customerReminders)).toBe(1);
  expect(await db().$count(vouchers)).toBe(1);
});

it("waits until the cooldown is over", async () => {
  await remind({ withDiscount: false });
  await expect(remind()).rejects.toMatchObject(refused);
  await db()
    .update(customerReminders)
    .set({ openedAt: ago(29) });
  await expect(remind()).rejects.toMatchObject(refused);
  await db()
    .update(customerReminders)
    .set({ openedAt: ago(30) });
  await remind();
  expect(await db().$count(customerReminders)).toBe(2);
});

it("stops at twenty a day per branch, also when they arrive at once", async () => {
  const made = await db()
    .insert(customers)
    .values(
      Array.from({ length: 24 }, (_, index) => ({
        shopId: data.shop.id,
        name: `Lama ${index}`,
        whatsapp: `62812000200${10 + index}`,
      })),
    )
    .returning({ id: customers.id });
  await db()
    .insert(orders)
    .values(
      made.map(({ id }, index) => ({
        id: randomUUID(),
        shopId: data.shop.id,
        customerId: id,
        orderDate: dayOf(ago(80), "Asia/Jakarta"),
        dailyNumber: index + 1,
        trackingCode: randomUUID(),
        status: "completed" as const,
        receivedAt: ago(80),
        completedAt: ago(80),
        dueAt: ago(80),
        createdBy: cashier.id,
      })),
    );
  const results = await Promise.allSettled(made.map(({ id }) => remind({ customerId: id })));
  expect(fulfilled(results)).toBe(20);
  expect(await db().$count(customerReminders)).toBe(20);
  expect((await listAwayCustomers(cashier, { days: null, cursor: 0 })).leftToday).toBe(0);
  // Another branch has its own limit and its own list.
  const other = inShop(data.owner, data.secondShop);
  expect(await listAwayCustomers(other, { days: null, cursor: 0 })).toMatchObject({
    total: 0,
    leftToday: 20,
  });
  // The next day starts again.
  await db()
    .update(customerReminders)
    .set({ openedAt: ago(1) });
  await remind();
}, 30_000);

it("gives no discount when the branch turned it off, and always tells how to stop", async () => {
  await updateReminderSettings(owner, { ...settings, reminderVoucherEnabled: false });
  expect((await getReminderPreview(cashier, customerId)).messages.discount).toBeNull();
  await expect(remind()).rejects.toMatchObject(refused);
  const { message } = await remind({ withDiscount: false, text: "Halo Bu, kami buka lagi." });
  expect(message).toBe(
    "Halo Bu, kami buka lagi.\n\nTidak ingin menerima pesan seperti ini? Balas STOP.",
  );
  expect(await db().$count(vouchers)).toBe(0);
});

it("counts who came back and what they paid, each order for one reminder", async () => {
  await updateReminderSettings(owner, { ...settings, reminderCooldownDays: 1 });
  const results = () => getReminderResults(owner);
  await remind({ withDiscount: false });
  await db().update(customerReminders).set({ openedAt: sql`now() - interval '1 minute'` });
  const [first] = await db().select().from(customerReminders);
  expect(await results()).toEqual({ reminded: 1, returned: 0, income: 0 });

  // Two reminders before the same order: only the last one gets it.
  await db()
    .insert(customerReminders)
    .values({
      id: randomUUID(),
      shopId: data.shop.id,
      customerId,
      openedAt: new Date((first?.openedAt.getTime() ?? 0) + 1000),
      openedBy: cashier.id,
    });
  const paid = await createOrder(cashier, orderInput(data, { customerId, payment: cash(24_000) }));
  await createOrder(cashier, orderInput(data, { customerId, payment: cash(10_000) }));
  expect(await results()).toEqual({ reminded: 2, returned: 1, income: 34_000 });
  await cancelOrder(owner, paid.id, "Salah");
  expect(await results()).toEqual({ reminded: 2, returned: 1, income: 10_000 });
});

it("keeps settings and results with the owner, and reminders away from washing staff", async () => {
  const forbidden = { code: "FORBIDDEN" };
  await expect(getReminderResults(cashier)).rejects.toMatchObject(forbidden);
  await expect(updateReminderSettings(cashier, settings)).rejects.toMatchObject(forbidden);
  const operator = data.as.operator;
  await expect(listAwayCustomers(operator, { days: null, cursor: 0 })).rejects.toMatchObject(
    forbidden,
  );
  await expect(getReminderPreview(operator, customerId)).rejects.toMatchObject(forbidden);
  await expect(remind({}, operator)).rejects.toMatchObject(forbidden);
  expect(await getShopSettings(owner)).toMatchObject({ inactiveAfterDays: 60 });
});

it("never reminds someone whose data was erased", async () => {
  await eraseCustomer(owner, customerId);
  expect(await away()).toEqual([]);
  await expect(remind()).rejects.toMatchObject({ code: "NOT_FOUND" });
});
