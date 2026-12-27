import { eq, ne } from "drizzle-orm";
import { afterAll, beforeEach, expect, it } from "vitest";
import {
  createCustomer,
  eraseCustomer,
  getCustomerDetail,
  listCustomers,
  updateCustomer,
} from "@/modules/customers";
import type { ShopActor } from "@/modules/identity";
import { cancelOrder, createOrder, getOrder } from "@/modules/orders";
import { receivePayment } from "@/modules/payments";
import { getDashboard } from "@/modules/reports";
import { closeDb, db } from "@/server/db/client";
import { customerPackages, orders } from "@/server/db/schema";
import { dayOf } from "@/shared/lib/dates";
import { cash, freshSeed, inShop, orderInput } from "./helpers";

let data: Awaited<ReturnType<typeof freshSeed>>;
let cashier: ShopActor;
let owner: ShopActor;
let operator: ShopActor;

beforeEach(async () => {
  data = await freshSeed();
  cashier = data.as.cashier;
  owner = data.as.owner;
  operator = data.as.operator;
});
afterAll(closeDb);

const newCustomer = () =>
  createCustomer(cashier, { name: "Dewi", whatsapp: "6281200000777", notes: null });
const rest = { notes: null, acceptsReminders: true };
const sale = (customerId: string) =>
  orderInput(data, {
    customerId,
    items: [{ kind: "package", id: data.pack.id, quantity: 1 }],
    expectedTotal: 140_000,
    payment: cash(140_000),
  });
const income = async () => {
  const today = dayOf(new Date(), "Asia/Jakarta");
  return (await getDashboard(owner, { from: today, to: today })).income;
};

it("sells a package as income of today, once, and keeps the quota", async () => {
  const { id } = await newCustomer();
  const before = await income();
  const input = sale(id);
  // The same tap sent several times.
  const sent = await Promise.all([1, 2, 3].map(() => createOrder(cashier, input)));
  expect(new Set(sent.map((order) => order.id)).size).toBe(1);
  expect(await db().$count(customerPackages)).toBe(1);
  expect(await income()).toBe(before + 140_000);
  expect(sent[0]?.messages.saved).toContain("paket prabayar");

  const list = await listCustomers(cashier, { query: "Dewi", cursor: 0 });
  expect(list.items).toMatchObject([{ name: "Dewi", orderCount: 1, quota: 20 }]);

  // Using the quota is not income a second time.
  const [owned] = (await getCustomerDetail(cashier, id)).packages;
  const used = await createOrder(
    cashier,
    orderInput(data, {
      customerId: id,
      benefit: { kind: "package", id: owned?.id ?? "" },
      expectedTotal: 0,
    }),
  );
  expect(await income()).toBe(before + 140_000);
  expect((await getCustomerDetail(cashier, id)).packages).toMatchObject([
    {
      quantity: 20,
      remaining: 17,
      state: "active",
      usages: [{ orderId: used.id, orderNumber: used.number, quantity: 3 }],
    },
  ]);

  // Cancelling both gives the money back and removes the quota.
  await cancelOrder(owner, used.id, "Salah");
  expect((await getCustomerDetail(cashier, id)).packages).toMatchObject([
    { remaining: 20, usages: [] },
  ]);
  await cancelOrder(owner, input.id, "Batal beli");
  expect((await getCustomerDetail(cashier, id)).packages).toEqual([]);
  expect((await listCustomers(cashier, { query: "Dewi", cursor: 0 })).items).toMatchObject([
    { orderCount: 0, lastVisitOn: null, quota: null },
  ]);
  expect(await income()).toBe(before);
});

it("finds customers by name or number, and changes them", async () => {
  const { id } = await newCustomer();
  const find = async (query: string) =>
    (await listCustomers(cashier, { query, cursor: 0 })).items.map((row) => row.name);
  expect(await find("dew")).toEqual(["Dewi"]);
  expect(await find("0812-0000-0777")).toEqual(["Dewi"]);
  expect((await find("")).length).toBeGreaterThan(1);

  await updateCustomer(cashier, { id, name: "Bu Dewi", whatsapp: "6281200000778", ...rest });
  expect(await getCustomerDetail(cashier, id)).toMatchObject({
    name: "Bu Dewi",
    whatsapp: "6281200000778",
  });
  const [other] = (await listCustomers(cashier, { query: "Rina", cursor: 0 })).items;
  await expect(
    updateCustomer(cashier, { id, name: "Bu Dewi", whatsapp: other?.whatsapp ?? "", ...rest }),
  ).rejects.toMatchObject({ code: "CONFLICT", message: expect.stringContaining("Rina") });
});

it("allows the same number in another branch, as another customer", async () => {
  const other = inShop(data.owner, data.secondShop);
  const here = await newCustomer();
  const there = await createCustomer(other, {
    name: "Dewi",
    whatsapp: "6281200000777",
    notes: null,
  });
  expect(there.id).not.toBe(here.id);
  await expect(getCustomerDetail(other, here.id)).rejects.toMatchObject({ code: "NOT_FOUND" });
});

it("puts who came last on top, counts only valid orders, and loads in parts", async () => {
  await Promise.all(
    Array.from({ length: 31 }, (_, i) =>
      createCustomer(cashier, { name: `Baru ${i}`, whatsapp: `62812000100${10 + i}`, notes: null }),
    ),
  );
  const { id } = await newCustomer();
  const kept = await createOrder(cashier, orderInput(data, { customerId: id }));
  const cancelled = await createOrder(cashier, orderInput(data, { customerId: id }));
  await cancelOrder(owner, cancelled.id, "Salah");
  await db().update(orders).set({ orderDate: "2026-01-05" }).where(ne(orders.id, kept.id));
  const first = await listCustomers(cashier, { query: "", cursor: 0 });
  expect(first.items[0]).toMatchObject({ name: "Dewi", orderCount: 1, awayDays: null });
  expect(first.items[1]?.awayDays).toBeGreaterThan(60);
  expect(first.items).toHaveLength(30);
  const second = await listCustomers(cashier, { query: "", cursor: first.nextCursor ?? 0 });
  expect(second.nextCursor).toBeNull();
  const ids = [...first.items, ...second.items].map((row) => row.id);
  expect(new Set(ids).size).toBe(first.total);

  const detail = await getCustomerDetail(cashier, id);
  expect(detail).toMatchObject({ orderCount: 1, totalPaid: 0, acceptsReminders: true });
  expect(detail.recentOrders).toMatchObject([{ id: kept.id, total: 24_000, packageKilos: 0 }]);
});

it("erases personal data only when nothing is open, and keeps the orders", async () => {
  const { id } = await createCustomer(cashier, {
    name: "Dewi",
    whatsapp: "6281200000777",
    notes: "Rumah pagar hijau",
  });
  const order = await createOrder(cashier, orderInput(data, { customerId: id }));
  await expect(eraseCustomer(cashier, id)).rejects.toMatchObject({ code: "FORBIDDEN" });
  const refused = (reason: string) =>
    expect(eraseCustomer(owner, id)).rejects.toMatchObject({
      code: "RULE_VIOLATION",
      message: expect.stringContaining(reason),
    });
  await refused("masih di toko");
  await db()
    .update(orders)
    .set({ status: "completed", completedAt: new Date() })
    .where(eq(orders.id, order.id));
  await refused("belum lunas");
  await receivePayment(cashier, order.id, cash(24_000));
  const pack = await createOrder(cashier, sale(id));
  await refused("masih aktif");
  await cancelOrder(owner, pack.id, "Batal");

  const before = await income();
  await eraseCustomer(owner, id);
  await expect(getCustomerDetail(owner, id)).rejects.toMatchObject({ code: "NOT_FOUND" });
  expect((await listCustomers(owner, { query: "Dewi", cursor: 0 })).total).toBe(0);
  const kept = await getOrder(owner, order.id);
  expect(kept).toMatchObject({ total: 24_000, customer: { whatsapp: "" } });
  expect(JSON.stringify(kept)).not.toContain("Dewi");
  expect(await income()).toBe(before);
  await expect(createOrder(cashier, orderInput(data, { customerId: id }))).rejects.toMatchObject({
    code: "NOT_FOUND",
  });
  // The number is free again, for a new customer.
  expect((await newCustomer()).id).not.toBe(id);
});

it("keeps customer management away from washing staff", async () => {
  const { id } = await newCustomer();
  const refused = { code: "FORBIDDEN" };
  await expect(listCustomers(operator, { query: "", cursor: 0 })).rejects.toMatchObject(refused);
  await expect(getCustomerDetail(operator, id)).rejects.toMatchObject(refused);
  await expect(
    updateCustomer(operator, { id, name: "X", whatsapp: "6281200000779", ...rest }),
  ).rejects.toMatchObject(refused);
  await expect(createOrder(operator, sale(id))).rejects.toMatchObject(refused);
});
