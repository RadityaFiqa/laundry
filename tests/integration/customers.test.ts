import { eq } from "drizzle-orm";
import { afterAll, beforeEach, expect, it } from "vitest";
import {
  createCustomer,
  getCustomerDetail,
  getReminder,
  listCustomers,
  markReminded,
  updateCustomer,
} from "@/modules/customers";
import type { Employee } from "@/modules/identity";
import { cancelOrder, createOrder } from "@/modules/orders";
import { getDashboard } from "@/modules/reports";
import { closeDb, db } from "@/server/db/client";
import { changeLogs, customerPackages, orders } from "@/server/db/schema";
import { dayOf } from "@/shared/lib/dates";
import { cash, freshSeed, orderInput } from "./helpers";

let data: Awaited<ReturnType<typeof freshSeed>>;
let cashier: Employee;
let owner: Employee;
let operator: Employee;
const as = ({ id, name, role }: Employee): Employee => ({ id, name, role });

beforeEach(async () => {
  data = await freshSeed();
  cashier = as(data.cashier);
  owner = as(data.owner);
  operator = { ...cashier, role: "operator" };
});
afterAll(closeDb);

const newCustomer = () => createCustomer(cashier, { name: "Dewi", whatsapp: "6281200000777" });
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

  const list = await listCustomers(cashier, { query: "", show: "package", lapsedDays: 30 });
  expect(list.items).toMatchObject([{ name: "Dewi", orderCount: 1, quota: { remaining: 20 } }]);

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
  expect(
    (await listCustomers(cashier, { query: "", show: "package", lapsedDays: 30 })).items,
  ).toEqual([]);
  expect(await income()).toBe(before);
});

it("finds customers by name or number, and changes them", async () => {
  const { id } = await newCustomer();
  const find = async (query: string) =>
    (await listCustomers(cashier, { query, show: "all", lapsedDays: 30 })).items.map(
      (row) => row.name,
    );
  expect(await find("dew")).toEqual(["Dewi"]);
  expect(await find("0812-0000-0777")).toEqual(["Dewi"]);
  expect((await find("")).length).toBeGreaterThan(1);

  await updateCustomer(cashier, { id, name: "Bu Dewi", whatsapp: "6281200000778" });
  expect(await getCustomerDetail(cashier, id)).toMatchObject({
    name: "Bu Dewi",
    whatsapp: "6281200000778",
  });
  const [other] = (await listCustomers(cashier, { query: "Rina", show: "all", lapsedDays: 30 }))
    .items;
  await expect(
    updateCustomer(cashier, { id, name: "Bu Dewi", whatsapp: other?.whatsapp ?? "" }),
  ).rejects.toMatchObject({ code: "CONFLICT" });
});

it("keeps customer management away from washing staff", async () => {
  const { id } = await newCustomer();
  const refused = { code: "FORBIDDEN" };
  await expect(
    listCustomers(operator, { query: "", show: "all", lapsedDays: 30 }),
  ).rejects.toMatchObject(refused);
  await expect(getCustomerDetail(operator, id)).rejects.toMatchObject(refused);
  await expect(
    updateCustomer(operator, { id, name: "X", whatsapp: "6281200000779" }),
  ).rejects.toMatchObject(refused);
  await expect(createOrder(operator, sale(id))).rejects.toMatchObject(refused);
});

it("lists who has not washed for a while, and prepares a reminder with an offer", async () => {
  const lapsed = async (lapsedDays = 30) =>
    (await listCustomers(cashier, { query: "", show: "lapsed", lapsedDays })).items;
  const ago = (days: number) => new Date(Date.now() - days * 86_400_000);
  // Registered 45 days ago and never came.
  expect(await lapsed()).toMatchObject([{ name: "Bu Wulan", daysAway: null, remindedAt: null }]);

  const { id: orderId, customerId } = data.orders[3] as (typeof data.orders)[number];
  await db()
    .update(orders)
    .set({ receivedAt: ago(70) })
    .where(eq(orders.id, orderId));
  // Their laundry is still on the shelf, so there is nothing to remind them of here.
  expect((await lapsed()).map((row) => row.name)).toEqual(["Bu Wulan"]);
  await expect(getReminder(cashier, customerId)).rejects.toMatchObject({ code: "RULE_VIOLATION" });
  await db()
    .update(orders)
    .set({ status: "completed", completedAt: ago(68) })
    .where(eq(orders.id, orderId));
  expect(await lapsed(60)).toMatchObject([{ name: "Ibu Sari", daysAway: 70 }]);
  expect(await lapsed(90)).toEqual([]);

  // Buying a package is not washing, and the reminder mentions what is left of it.
  await createOrder(cashier, sale(customerId));
  expect(await lapsed(60)).toMatchObject([{ name: "Ibu Sari", quota: { remaining: 20 } }]);
  const { options } = await getReminder(cashier, customerId);
  expect(options.map((option) => option.label)).toEqual([
    "Ingatkan saja",
    "Akhir tahun 10%",
    "Paket 20 kilo",
  ]);
  expect(options[0]?.message).toContain("sudah lama Anda tidak mencuci di LaundryKu");
  expect(options[0]?.message).toContain("tersisa 20 kg");
  expect(options[1]?.message).toContain("diskon 10% minimal Rp50.000");
  expect(options[2]?.message).toContain("seharga Rp140.000, hemat Rp20.000");

  // Whoever was reminded moves behind the others, and it is on record who did it.
  await markReminded(cashier, customerId);
  expect((await lapsed()).map((row) => [row.name, row.remindedAt !== null])).toEqual([
    ["Bu Wulan", false],
    ["Ibu Sari", true],
  ]);
  const log = await db().select().from(changeLogs).where(eq(changeLogs.rowId, customerId));
  expect(log.at(-1)).toMatchObject({
    changedColumns: ["reminded_at"],
    changedBy: cashier.id,
  });

  // Back in the shop: off the list, also when the reminder screen is still open.
  await createOrder(cashier, orderInput(data, { customerId }));
  expect((await lapsed()).map((row) => row.name)).toEqual(["Bu Wulan"]);
  await expect(markReminded(cashier, customerId)).rejects.toMatchObject({ code: "RULE_VIOLATION" });
  await expect(getReminder(operator, customerId)).rejects.toMatchObject({ code: "FORBIDDEN" });
});
