import { eq } from "drizzle-orm";
import { afterAll, beforeEach, expect, it } from "vitest";
import { listUsablePackages } from "@/modules/customers";
import { submitFeedback } from "@/modules/feedback";
import type { ShopActor } from "@/modules/identity";
import {
  cancelOrder,
  changeOrderStatus,
  createOrder,
  getOrder,
  getTracking,
  handOverOrder,
  quoteOrder,
} from "@/modules/orders";
import type { CreateOrderInput } from "@/modules/orders/contract";
import { getOwnedPackage, listPackageHolders, savePackage } from "@/modules/packages";
import { voidPayment } from "@/modules/payments";
import { closeDb, db } from "@/server/db/client";
import { customerPackages, feedback, packageUsages, vouchers } from "@/server/db/schema";
import { cash, freshSeed, fulfilled, orderInput } from "./helpers";

let data: Awaited<ReturnType<typeof freshSeed>>;
let cashier: ShopActor;
let owner: ShopActor;
let customerId: string;

beforeEach(async () => {
  data = await freshSeed();
  cashier = data.as.cashier;
  owner = data.as.owner;
  customerId = data.orders[3]?.customerId ?? "";
});
afterAll(closeDb);

const service = (name: string, quantity: number) => ({
  kind: "service" as const,
  id: data.services.find((row) => row.name === name)?.id ?? "",
  quantity,
});
const pack = (quantity = 1) => ({ kind: "package" as const, id: data.pack.id, quantity });

const order = (
  items: CreateOrderInput["items"],
  expectedQuota: number,
  expectedTotal: number,
  changes: Partial<CreateOrderInput> = {},
) =>
  createOrder(
    cashier,
    orderInput(data, { customerId, items, expectedQuota, expectedTotal, ...changes }),
  );

const buyPackage = () =>
  order([pack()], 0, 140_000, { usePackages: false, payment: cash(140_000) });
const remaining = async () =>
  (await listUsablePackages(cashier, customerId)).map((item) => item.remaining);

/** The customer of the examples: 9.1 kg left of Paket 20 kilo. */
async function with91() {
  const sale = await buyPackage();
  await order([service("Cuci setrika", 10.9)], 20, 0);
  expect(await remaining()).toEqual([9.1]);
  return sale;
}
const refused = { code: "RULE_VIOLATION" };
const stale = { code: "CONFLICT" };

it("takes the weight from the package and charges only the other services", async () => {
  await with91();
  const items = [service("Cuci setrika", 3.2), service("Kemeja", 2)];
  const quote = await quoteOrder(cashier, orderInput(data, { customerId, items }));
  expect(quote).toMatchObject({
    subtotal: 45_600,
    packageCovered: 25_600,
    total: 20_000,
    quota: 9.1,
    packages: [{ label: "Paket 20 kilo", before: 9.1, used: 3.2, after: 5.9, shortage: null }],
  });
  const saved = await order(items, 9.1, 20_000);
  expect(saved).toMatchObject({
    total: 20_000,
    packageUse: { label: "Paket 20 kilo", kilos: 3.2, amount: 25_600 },
    benefit: null,
  });
  expect(await remaining()).toEqual([5.9]);
  const tracking = await getTracking(saved.trackingUrl.split("/").at(-1) ?? "");
  expect(tracking?.packages).toMatchObject([{ remaining: 5.9, quantity: 20, usedHere: 3.2 }]);
});

it("charges the shortage at the normal price", async () => {
  await with91();
  const items = [service("Cuci setrika", 10.5)];
  const quote = await quoteOrder(cashier, orderInput(data, { customerId, items }));
  expect(quote).toMatchObject({
    total: 11_200,
    packages: [
      {
        used: 9.1,
        after: 0,
        shortage: {
          kilos: 1.4,
          amount: 11_200,
          offers: [{ name: "Paket 20 kilo", price: 140_000, after: 18.6 }],
        },
      },
    ],
  });
  const saved = await order(items, 9.1, 11_200);
  expect(await remaining()).toEqual([]);
  // The page of this order still tells that the package is now empty.
  const tracking = await getTracking(saved.trackingUrl.split("/").at(-1) ?? "");
  expect(tracking?.packages).toMatchObject([{ state: "empty", remaining: 0, usedHere: 9.1 }]);
});

it("covers the shortage with a package sold on the same order", async () => {
  const sale = await with91();
  const items = [service("Cuci setrika", 10.5), pack()];
  const quote = await quoteOrder(cashier, orderInput(data, { customerId, items }));
  expect(quote).toMatchObject({ total: 140_000, packages: [{ used: 10.5, after: 18.6 }] });
  await expect(order(items, 9.1, 140_000, { payment: cash(100_000) })).rejects.toMatchObject(
    refused,
  );
  const saved = await order(items, 9.1, 140_000, { payment: cash(140_000) });
  expect(saved).toMatchObject({ status: "received", balanceDue: 0, packageUse: { kilos: 10.5 } });
  expect(await remaining()).toEqual([18.6]);

  // The old package cannot be cancelled, it was used. This order can, although it used its own.
  await expect(cancelOrder(owner, sale.id, "Batal")).rejects.toMatchObject(refused);
  await cancelOrder(owner, saved.id, "Salah");
  expect(await remaining()).toEqual([9.1]);
});

it("uses the package that expires first, and never an expired one", async () => {
  await buyPackage();
  await order([pack()], 0, 140_000, { usePackages: false, payment: cash(140_000) });
  const [first, second] = await db().select().from(customerPackages);
  const expire = (id = "", expiresAt: string) =>
    db()
      .update(customerPackages)
      .set({ expiresAt: new Date(expiresAt) })
      .where(eq(customerPackages.id, id));
  const soon = new Date(Date.now() + 3 * 86_400_000).toISOString();
  await expire(second?.id, soon);
  await order([service("Cuci setrika", 21)], 40, 0);
  const usages = await db().select().from(packageUsages);
  expect(Object.fromEntries(usages.map((row) => [row.customerPackageId, row.quantity]))).toEqual({
    [second?.id ?? ""]: "20.0",
    [first?.id ?? ""]: "1.0",
  });
  await expire(first?.id, "2026-01-01");
  expect(await remaining()).toEqual([]);
  expect((await listPackageHolders(cashier)).items).toEqual([]);
});

it("lets the customer keep their kilos", async () => {
  await with91();
  const items = [service("Cuci setrika", 3)];
  const off = { usePackages: false };
  expect(await quoteOrder(cashier, orderInput(data, { customerId, items, ...off }))).toMatchObject({
    total: 24_000,
    quota: 0,
    packages: [{ before: 9.1, used: 0, after: 9.1 }],
  });
  await order(items, 0, 24_000, off);
  expect(await remaining()).toEqual([9.1]);
});

it("never gives the same kilos to two orders", async () => {
  await with91();
  const items = [service("Cuci setrika", 3)];
  // All of them saw 9.1 kg, so only the first may take from it.
  const results = await Promise.allSettled(Array.from({ length: 6 }, () => order(items, 9.1, 0)));
  expect(fulfilled(results)).toBe(1);
  for (const row of results)
    if (row.status === "rejected") {
      expect(row.reason).toMatchObject(stale);
      expect(row.reason.message).toContain("6,1 kg");
    }
  expect(await remaining()).toEqual([6.1]);
});

it("stores a repeated order once, and refuses the same id with other contents", async () => {
  await with91();
  const input = orderInput(data, {
    customerId,
    items: [service("Cuci setrika", 3)],
    expectedQuota: 9.1,
    expectedTotal: 0,
  });
  await Promise.all([1, 2, 3].map(() => createOrder(cashier, input)));
  expect(await remaining()).toEqual([6.1]);
  await expect(
    createOrder(cashier, { ...input, items: [service("Cuci setrika", 5)] }),
  ).rejects.toMatchObject(stale);
});

it("takes a discount only from the part that is paid", async () => {
  await with91();
  const { id, trackingCode } = data.orders[3] as (typeof data.orders)[number];
  await handOverOrder(cashier, { id, payment: null });
  await submitFeedback({ code: trackingCode, rating: 5, topics: [], comment: null });
  const [voucher] = await db().select().from(vouchers);
  const benefit = { kind: "voucher" as const, id: voucher?.id ?? "" };
  // Everything is covered, so there is nothing to take off.
  await expect(order([service("Cuci setrika", 3)], 9.1, 0, { benefit })).rejects.toMatchObject(
    refused,
  );
  // 1.4 kg is paid: Rp11.200 minus Rp5.000.
  const saved = await order([service("Cuci setrika", 10.5)], 9.1, 6200, { benefit });
  expect(saved).toMatchObject({
    subtotal: 84_000,
    packageUse: { amount: 72_800 },
    benefit: { amount: 5000 },
    total: 6200,
  });
  await cancelOrder(owner, saved.id, "Salah");
  expect(await remaining()).toEqual([9.1]);
});

it("checks the minimum of a discount against what is paid", async () => {
  await with91();
  const benefit = { kind: "promotion" as const, id: data.promotion.id };
  // Worth Rp80.000, but only Rp7.200 of it is paid.
  await expect(order([service("Cuci setrika", 10)], 9.1, 6480, { benefit })).rejects.toMatchObject(
    refused,
  );
});

it("sells a package only when it is paid in full, and finishes that order at once", async () => {
  await expect(
    order([pack()], 0, 140_000, { usePackages: false, payment: cash(100_000) }),
  ).rejects.toMatchObject(refused);
  const sale = await buyPackage();
  expect(sale).toMatchObject({ status: "completed", hasLaundry: false, balanceDue: 0 });
  expect(await remaining()).toEqual([20]);
  await expect(voidPayment(owner, sale.payments[0]?.id ?? "", "Salah")).rejects.toMatchObject(
    refused,
  );
  // No laundry, so no feedback and no discount for it.
  const code = sale.trackingUrl.split("/").at(-1) ?? "";
  await expect(
    submitFeedback({ code, rating: 5, topics: [], comment: null }),
  ).rejects.toMatchObject(refused);
});

it("cancels the sale of a package only while nobody washed with it", async () => {
  const sale = await buyPackage();
  const used = await order([service("Cuci setrika", 2)], 20, 0);
  await expect(cancelOrder(owner, sale.id, "Batal beli")).rejects.toMatchObject(refused);
  await cancelOrder(owner, used.id, "Batal cuci");
  await cancelOrder(owner, sale.id, "Batal beli");
  expect(await remaining()).toEqual([]);
});

it("moves an order that is fully covered through the shop without a payment", async () => {
  await buyPackage();
  const { id } = await order([service("Cuci setrika", 2)], 20, 0);
  await changeOrderStatus(cashier, id, { from: "received", to: "ready", shelf: "A1" });
  await handOverOrder(cashier, { id, payment: null });
  expect((await getOrder(cashier, id)).status).toBe("completed");
  expect(await db().$count(feedback, eq(feedback.orderId, id))).toBe(0);
});

it("shows who holds a package and every kilo that was used", async () => {
  const sale = await buyPackage();
  const used = await order([service("Cuci setrika", 18.5)], 20, 0);
  const holders = await listPackageHolders(cashier);
  expect(holders).toMatchObject({
    activeCount: 1,
    remaining: 1.5,
    items: [{ customerName: "Ibu Sari", isLow: true, endsInDays: null }],
  });
  const id = holders.items[0]?.id ?? "";
  const detail = await getOwnedPackage(cashier, id);
  expect(detail).toMatchObject({
    remaining: 1.5,
    sale: { orderId: sale.id, price: 140_000 },
    usages: [{ orderId: used.id, quantity: 18.5 }],
  });
  expect(detail.message).toContain("sisa 1,5 kg dari 20 kg");
  await expect(listPackageHolders(data.as.operator)).rejects.toMatchObject({ code: "FORBIDDEN" });
  await expect(getOwnedPackage(data.as.operator, id)).rejects.toMatchObject({ code: "FORBIDDEN" });
});

it("sells packages only for services by weight", async () => {
  await expect(
    savePackage(owner, null, {
      name: "Paket kemeja",
      serviceId: service("Kemeja", 1).id,
      quantity: 10,
      price: 90_000,
      validDays: 90,
      isActive: true,
      showOnTracking: false,
    }),
  ).rejects.toMatchObject(refused);
});
