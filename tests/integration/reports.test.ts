import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { afterAll, beforeEach, expect, it } from "vitest";
import { getExpenses, recordExpense, voidExpense } from "@/modules/expenses";
import type { ExpenseInput } from "@/modules/expenses/contract";
import type { Employee } from "@/modules/identity";
import { cancelOrder, createOrder } from "@/modules/orders";
import { voidPayment } from "@/modules/payments";
import { getDashboard, getReport, getReportDetails } from "@/modules/reports";
import { countSupplies, listSupplies, saveSupply } from "@/modules/supplies";
import { closeDb, db } from "@/server/db/client";
import { expenses, payments, supplyMovements } from "@/server/db/schema";
import { addDays, dayOf, instantAt } from "@/shared/lib/dates";
import { cash, freshSeed, orderInput } from "./helpers";

let data: Awaited<ReturnType<typeof freshSeed>>;
let owner: Employee;
let cashier: Employee;
const as = ({ id, name, role }: Employee): Employee => ({ id, name, role });
const zone = "Asia/Jakarta";
const today = dayOf(new Date(), zone);
const only = (day: string) => ({ from: day, to: day });
const total = (rows: { amount: number }[]) => rows.reduce((sum, row) => sum + row.amount, 0);
const expense = (changes: Partial<ExpenseInput> = {}): ExpenseInput => ({
  id: randomUUID(),
  category: "utilities",
  amount: 50_000,
  spentOn: today,
  method: "cash",
  notes: "Listrik",
  purchase: null,
  ...changes,
});

beforeEach(async () => {
  data = await freshSeed();
  owner = as(data.owner);
  cashier = as(data.cashier);
});
afterAll(closeDb);

async function detergent() {
  await saveSupply(owner, null, {
    name: "Deterjen cair",
    unit: "liter",
    lowStockThreshold: 5,
    isActive: true,
  });
  const [supply] = await listSupplies(owner);
  if (!supply) throw new Error("No supply");
  return supply;
}

it("puts a payment at midnight on the right day of the shop", async () => {
  const day = "2026-03-10";
  const at = [
    [instantAt(day, "00:00", zone), 1_000],
    [new Date(instantAt(addDays(day, 1), "00:00", zone).getTime() - 1), 20_000],
    [instantAt(addDays(day, 1), "00:00", zone), 300_000],
    [new Date(instantAt(day, "00:00", zone).getTime() - 1), 4_000_000],
  ] as const;
  await db()
    .insert(payments)
    .values(
      at.map(([paidAt, amount]) => ({
        id: randomUUID(),
        orderId: data.orders[0]?.id ?? "",
        amount,
        method: "qris" as const,
        paidAt,
        receivedBy: cashier.id,
      })),
    );
  expect(await getDashboard(owner, only(day))).toMatchObject({
    income: 21_000,
    previousIncome: 4_000_000,
    byMethod: { cash: 0, qris: 21_000, transfer: 0 },
  });
  expect((await getReport(owner, only(addDays(day, 1)))).income).toBe(300_000);
});

it("adds up to the stored payments and expenses, without the voided ones", async () => {
  const sale = await createOrder(
    cashier,
    orderInput(data, {
      items: [
        { kind: "service", id: data.services[0]?.id ?? "", quantity: 3.3 },
        { kind: "service", id: data.services[3]?.id ?? "", quantity: 1 },
        { kind: "service", id: data.services[1]?.id ?? "", quantity: 1.7 },
      ],
      expectedTotal: 46_600,
      payment: cash(33_333),
    }),
  );
  const mistake = await createOrder(cashier, orderInput(data, { payment: cash(24_000) }));
  await voidPayment(owner, mistake.payments[0]?.id ?? "", "Salah catat");
  const cancelled = await createOrder(cashier, orderInput(data, { payment: cash(24_000) }));
  await cancelOrder(owner, cancelled.id, "Batal");
  await recordExpense(owner, expense({ amount: 12_345 }));
  await recordExpense(owner, expense({ amount: 7_000, category: "rent", notes: "Sewa" }));
  const wrong = expense({ amount: 999_000 });
  await recordExpense(owner, wrong);
  await voidExpense(owner, wrong.id, "Salah catat");

  const month = { from: addDays(today, -26), to: today };
  const report = await getReport(owner, month);
  const paid = (await db().select().from(payments)).filter((row) => !row.voidedAt);
  const spent = (await db().select().from(expenses)).filter((row) => !row.voidedAt);
  expect(report.income).toBe(total(paid));
  expect(report.expense).toBe(total(spent));
  expect(report.expense).toBe(19_345);
  expect(report.difference).toBe(report.income - report.expense);
  expect(total(report.incomeSeries.buckets)).toBe(report.income);
  expect(total(report.expenseSeries.buckets)).toBe(report.expense);
  expect(total(report.byService)).toBe(report.income);
  expect(total(report.byCategory)).toBe(report.expense);
  expect((await getExpenses(owner, month)).total).toBe(report.expense);

  const details = await getReportDetails(owner, month);
  expect(total(details.payments)).toBe(report.income);
  expect(JSON.stringify(details)).not.toMatch(/Lestari|62811/);

  const dashboard = await getDashboard(owner, only(today));
  expect(dashboard.income).toBe(report.income);
  expect(total(dashboard.series.buckets)).toBe(report.income);
  expect(dashboard.newOrders).toBe(data.orders.length + 2);
  expect(dashboard.attention).toEqual({ late: 1, held: 1, ready: 1, feedback: 0 });
  // Seeded: 36.000 and 15.600 still to pay. Here: the rest of the sale and the voided payment.
  expect(dashboard.receivable).toBe(36_000 + 15_600 + sale.balanceDue + 24_000);
});

it("buys supplies once, raising the stock with the expense", async () => {
  const supply = await detergent();
  expect(supply).toMatchObject({ onHand: 0, isLow: true });
  const purchase = expense({
    category: "supplies",
    amount: 360_000,
    notes: "",
    purchase: { id: supply.id, quantity: 20 },
  });
  await Promise.all([1, 2, 3].map(() => recordExpense(owner, purchase)));
  expect(await listSupplies(owner)).toMatchObject([{ onHand: 20, isLow: false }]);
  expect((await getExpenses(owner, only(today))).expenses).toMatchObject([
    { description: "Deterjen cair, 20 liter", amount: 360_000 },
  ]);
  await expect(recordExpense(owner, { ...purchase, amount: 1 })).rejects.toMatchObject({
    code: "CONFLICT",
  });
  // Unknown supply: neither the expense nor the stock is stored.
  const broken = { ...purchase, id: randomUUID(), purchase: { id: randomUUID(), quantity: 1 } };
  await expect(recordExpense(owner, broken)).rejects.toMatchObject({ code: "NOT_FOUND" });
  expect(await db().$count(expenses, eq(expenses.id, broken.id))).toBe(0);
  await voidExpense(owner, purchase.id, "Dobel");
  expect(await listSupplies(owner)).toMatchObject([{ onHand: 0 }]);
});

it("corrects the stock to what was counted, also when counted twice at once", async () => {
  const supply = await detergent();
  await countSupplies(owner, { counts: [{ id: supply.id, onHand: 9.25 }] });
  await Promise.all(
    [1, 2, 3].map(() => countSupplies(owner, { counts: [{ id: supply.id, onHand: 4.5 }] })),
  );
  expect(await listSupplies(owner)).toMatchObject([{ onHand: 4.5, isLow: true }]);
  expect(await db().$count(supplyMovements)).toBe(2);
});

it("refuses future expenses and everyone but the owner", async () => {
  await expect(recordExpense(owner, expense({ spentOn: addDays(today, 1) }))).rejects.toMatchObject(
    { code: "RULE_VIOLATION" },
  );
  const forbidden = { code: "FORBIDDEN" };
  await expect(recordExpense(cashier, expense())).rejects.toMatchObject(forbidden);
  await expect(getReport(cashier, only(today))).rejects.toMatchObject(forbidden);
  await expect(getDashboard(cashier, only(today))).rejects.toMatchObject(forbidden);
  await expect(listSupplies(cashier)).rejects.toMatchObject(forbidden);
});
