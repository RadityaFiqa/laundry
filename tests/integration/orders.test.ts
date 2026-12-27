import { randomUUID } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { afterAll, beforeEach, expect, it } from "vitest";
import { updateService } from "@/modules/catalog";
import { createCustomer, searchCustomers } from "@/modules/customers";
import type { ShopActor } from "@/modules/identity";
import {
  cancelOrder,
  changeOrderStatus,
  changeOrderStatuses,
  createOrder,
  getOrder,
  getOrderBoard,
  getTracking,
  handOverOrder,
  holdOrder,
  quoteOrder,
  releaseOrder,
  searchOrders,
} from "@/modules/orders";
import { createOrderInput } from "@/modules/orders/contract";
import { receivePayment, voidPayment } from "@/modules/payments";
import { closeDb, db } from "@/server/db/client";
import { orders, payments } from "@/server/db/schema";
import { cash, freshSeed, fulfilled, inShop, orderInput } from "./helpers";

let data: Awaited<ReturnType<typeof freshSeed>>;
let cashier: ShopActor;
let owner: ShopActor;
let operator: ShopActor;
const service = (name: string) => data.services.find((row) => row.name === name)?.id ?? "";
const seeded = (index: number) => data.orders[index]?.id ?? "";

beforeEach(async () => {
  data = await freshSeed();
  cashier = data.as.cashier;
  owner = data.as.owner;
  operator = data.as.operator;
});
afterAll(closeDb);

it("prices the example order at Rp75.600 with a deposit", async () => {
  const items = [
    { kind: "service" as const, id: service("Cuci setrika"), quantity: 3.2 },
    { kind: "service" as const, id: service("Kemeja"), quantity: 2 },
    { kind: "service" as const, id: service("Bed cover"), quantity: 1 },
  ];
  const quote = await quoteOrder(cashier, orderInput(data, { items }));
  expect(quote).toMatchObject({ total: 75_600, longestDays: 2, hasLaundry: true });
  const order = await createOrder(
    cashier,
    orderInput(data, { items, bagCount: 2, payment: cash(40_000), expectedTotal: 75_600 }),
  );
  expect(order).toMatchObject({ total: 75_600, paid: 40_000, balanceDue: 35_600, bagCount: 2 });
  expect(order.number).toMatch(/^\d{4}-005$/);
  expect(order.messages.saved).toContain("Total Rp75.600, sisa Rp35.600");
  expect(order.messages.saved).toContain(order.trackingUrl);

  // A later price change leaves the order alone.
  const shirt = data.services.find((row) => row.name === "Kemeja");
  await updateService(owner, shirt?.id ?? "", {
    name: "Kemeja",
    unit: "piece",
    price: 99_000,
    turnaroundDays: 2,
    isActive: true,
  });
  expect((await getOrder(cashier, order.id)).total).toBe(75_600);
});

it("gives 40 simultaneous orders 40 different numbers", async () => {
  const created = await Promise.all(
    Array.from({ length: 40 }, () => createOrder(cashier, orderInput(data))),
  );
  expect(new Set(created.map((order) => order.number)).size).toBe(40);
  expect(
    created
      .map((order) => order.number.slice(5))
      .sort()
      .at(-1),
  ).toBe("044");
});

it("numbers the orders of two branches separately, even at the same moment", async () => {
  const other = inShop(data.owner, data.secondShop);
  const customer = await createCustomer(other, {
    name: "Bu Lain",
    whatsapp: "0812-9999-0001",
    notes: null,
  });
  const both = await Promise.all(
    Array.from({ length: 10 }, (_, i) =>
      i % 2
        ? createOrder(cashier, orderInput(data))
        : createOrder(other, orderInput(data, { customerId: customer.id })),
    ),
  );
  const elsewhere = both.filter((_, i) => i % 2 === 0).map((order) => order.number.slice(5));
  expect(elsewhere.sort()).toEqual(["001", "002", "003", "004", "005"]);
  expect(new Set(both.filter((_, i) => i % 2).map((order) => order.number)).size).toBe(5);
});

it("stores an order once when it is sent several times at once", async () => {
  const input = orderInput(data, { payment: cash(24_000) });
  const results = await Promise.all([1, 2, 3, 4].map(() => createOrder(cashier, input)));
  expect(new Set(results.map((order) => order.number)).size).toBe(1);
  expect(await db().$count(orders, eq(orders.id, input.id))).toBe(1);
  expect(await db().$count(payments, eq(payments.orderId, input.id))).toBe(1);
});

it("never trusts amounts from the phone", async () => {
  await expect(
    createOrder(cashier, orderInput(data, { expectedTotal: 1000 })),
  ).rejects.toMatchObject({ code: "CONFLICT" });
  await expect(
    createOrder(cashier, orderInput(data, { payment: cash(24_001) })),
  ).rejects.toMatchObject({ code: "RULE_VIOLATION" });
  // Neither attempt left anything behind, not even a used number.
  expect(await db().$count(orders)).toBe(4);
  expect((await createOrder(cashier, orderInput(data))).number).toMatch(/-005$/);
  for (const quantity of [0, -1, 1.25, Number.NaN])
    expect(
      createOrderInput.safeParse(
        orderInput(data, {
          items: [{ kind: "service", id: service("Cuci setrika"), quantity }],
        }),
      ).success,
    ).toBe(false);
});

it("refuses a due date in the past", async () => {
  await expect(
    createOrder(cashier, orderInput(data, { dueOn: "2020-01-01" })),
  ).rejects.toMatchObject({ code: "RULE_VIOLATION" });
});

it("keeps one customer per phone number", async () => {
  const input = { name: "Bu Tini", whatsapp: "6281200000018", notes: null };
  const [first, second] = [
    await createCustomer(cashier, input),
    await createCustomer(cashier, input),
  ];
  expect(second.id).toBe(first.id);
  await expect(createCustomer(cashier, { ...input, name: "Lain" })).rejects.toMatchObject({
    code: "CONFLICT",
  });
  expect(await searchCustomers(cashier, "0812-0000")).toMatchObject([{ name: "Bu Tini" }]);
  expect(await searchCustomers(cashier, "lest")).toMatchObject([
    { name: "Bu Lestari", orderCount: 1 },
  ]);
  expect(await searchCustomers(cashier, "%")).toEqual([]);
});

it("settles the balance and hands over exactly once", async () => {
  const input = { id: seeded(3), payment: null };
  await handOverOrder(cashier, input);
  await expect(handOverOrder(cashier, input)).rejects.toMatchObject({ code: "CONFLICT" });

  const order = await createOrder(cashier, orderInput(data));
  await changeOrderStatus(cashier, order.id, { from: "received", to: "ready", shelf: "A1" });
  await expect(
    handOverOrder(cashier, { id: order.id, payment: cash(24_001) }),
  ).rejects.toMatchObject({ code: "RULE_VIOLATION" });
  await expect(
    handOverOrder(cashier, { id: order.id, payment: cash(10_000) }),
  ).rejects.toMatchObject({ code: "RULE_VIOLATION" });
  expect((await getOrder(cashier, order.id)).paid).toBe(0);

  const payment = cash(24_000);
  const results = await Promise.allSettled(
    [1, 2, 3].map(() => handOverOrder(cashier, { id: order.id, payment })),
  );
  expect(fulfilled(results)).toBe(3);
  const done = await getOrder(cashier, order.id);
  expect(done).toMatchObject({ status: "completed", balanceDue: 0, paid: 24_000 });
  expect(done.payments).toHaveLength(1);
  expect(done.events.filter((event) => event.status === "completed")).toHaveLength(1);
});

it("does not hand over laundry that is not ready", async () => {
  await expect(handOverOrder(cashier, { id: seeded(0), payment: null })).rejects.toMatchObject({
    code: "RULE_VIOLATION",
  });
});

it("lets one of two people move an order", async () => {
  const results = await Promise.allSettled([
    changeOrderStatus(cashier, seeded(2), { from: "received", to: "washing" }),
    changeOrderStatus(operator, seeded(2), { from: "received", to: "drying" }),
  ]);
  expect(fulfilled(results)).toBe(1);
  const refused = results.find((result) => result.status === "rejected");
  expect(refused).toMatchObject({ reason: { code: "CONFLICT" } });
});

it("moves many at once and names the ones that could not", async () => {
  const [a, b] = [
    await createOrder(cashier, orderInput(data)),
    await createOrder(cashier, orderInput(data)),
  ];
  await holdOrder(operator, b.id, "Ada noda");
  const result = await changeOrderStatuses(operator, {
    ids: [a.id, b.id, seeded(0)],
    from: "received",
    to: "washing",
  });
  expect(result.moved).toBe(1);
  expect(result.failed).toHaveLength(2);
  expect(result.failed[0]).toMatchObject({ number: b.number, message: /ditahan/ as never });
  expect((await getOrder(cashier, a.id)).status).toBe("washing");
});

it("holds and releases with a reason", async () => {
  const id = seeded(2);
  await holdOrder(operator, id, "Kancing kurang");
  await expect(
    changeOrderStatus(operator, id, { from: "received", to: "washing" }),
  ).rejects.toMatchObject({ code: "RULE_VIOLATION" });
  await releaseOrder(operator, id);
  await changeOrderStatus(operator, id, { from: "received", to: "washing" });
});

it("cancels an order with its payments, and keeps both", async () => {
  const order = await createOrder(cashier, orderInput(data, { payment: cash(10_000) }));
  const code = order.trackingUrl.split("/").at(-1) ?? "";
  expect(await getTracking(code)).not.toBeNull();
  await expect(cancelOrder(cashier, order.id, "Salah input")).rejects.toMatchObject({
    code: "FORBIDDEN",
  });
  await cancelOrder(owner, order.id, "Salah input");
  await cancelOrder(owner, order.id, "Sekali lagi");
  const after = await getOrder(cashier, order.id);
  expect(after.cancellation).toMatchObject({ by: "Raka", reason: "Salah input" });
  expect(after.payments).toMatchObject([{ voidReason: "Nota dibatalkan: Salah input" }]);
  expect(after.paid).toBe(0);
  expect(await getTracking(code)).toBeNull();
  expect((await getOrderBoard(cashier)).orders.map((o) => o.id)).not.toContain(order.id);
  await expect(receivePayment(cashier, order.id, cash(1000))).rejects.toMatchObject({
    code: "RULE_VIOLATION",
  });
});

it("voids one payment, by the owner only", async () => {
  const payment = cash(10_000);
  const order = await createOrder(cashier, orderInput(data, { payment }));
  await expect(voidPayment(cashier, payment.id, "Salah jumlah")).rejects.toMatchObject({
    code: "FORBIDDEN",
  });
  await voidPayment(owner, payment.id, "Salah jumlah");
  expect(await getOrder(cashier, order.id)).toMatchObject({ paid: 0, balanceDue: 24_000 });
});

it("keeps operators away from money", async () => {
  for (const call of [
    () => createOrder(operator, orderInput(data)),
    () => quoteOrder(operator, orderInput(data)),
    () => handOverOrder(operator, { id: seeded(3), payment: null }),
    () => receivePayment(operator, seeded(2), cash(1000)),
    () => searchCustomers(operator, "a"),
    () => cancelOrder(operator, seeded(2), "Coba-coba"),
  ])
    await expect(call()).rejects.toMatchObject({ code: "FORBIDDEN" });
});

it("finds orders by number and by name", async () => {
  const [first] = (await getOrderBoard(operator)).orders;
  expect(await searchOrders(operator, first?.number ?? "")).toMatchObject([{ id: first?.id }]);
  expect(await searchOrders(operator, "lestari")).toMatchObject([{ customerName: "Bu Lestari" }]);
  await expect(getOrder(cashier, randomUUID())).rejects.toMatchObject({ code: "NOT_FOUND" });
});

it("shows customers nothing personal", async () => {
  await db().execute(sql`update customers set notes = 'Rahasia'`);
  const tracking = JSON.stringify(await getTracking(data.orders[0]?.trackingCode ?? ""));
  for (const secret of ["Lestari", "628110000000", "Rahasia", "Wati"])
    expect(tracking).not.toContain(secret);
});
