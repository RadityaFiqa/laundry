import "server-only";
import { findExpenses, sumByCategory } from "@/modules/expenses";
import type { Period } from "@/modules/expenses/contract";
import { countFollowUp } from "@/modules/feedback";
import { authorize, type Employee, listShops, type ShopActor } from "@/modules/identity";
import { db } from "@/server/db/client";
import { addDays, dayOf, daysBetween, instantAt } from "@/shared/lib/dates";
import { formatOrderNumber } from "@/shared/lib/order-number";
import type { AllShops, Dashboard, Report } from "./contract";
import { incomeByService, seriesOf } from "./domain";
import * as repository from "./repository";

const sum = (rows: { amount: number }[]) => rows.reduce((total, row) => total + row.amount, 0);

/** A day runs from midnight to midnight on the shop's clock. */
async function paymentsIn(
  { shopId, timeZone }: Pick<ShopActor, "shopId" | "timeZone">,
  { from, to }: Period,
) {
  const rows = await repository.listPayments(
    db(),
    shopId,
    instantAt(from, "00:00", timeZone),
    instantAt(addDays(to, 1), "00:00", timeZone),
  );
  return rows.map((row) => ({ ...row, day: dayOf(row.paidAt, timeZone) }));
}

export async function getDashboard(actor: ShopActor, period: Period): Promise<Dashboard> {
  authorize(actor, "reports:read");
  const { shopId } = actor;
  const { from, to } = period;
  const days = daysBetween(from, to) + 1;
  const previous = { from: addDays(from, -days), to: addDays(from, -1) };
  // One day on its own makes no chart, so it is shown at the end of its week.
  const chartFrom = days === 1 ? addDays(to, -6) : from;
  const first = days === 1 ? chartFrom : previous.from;
  const [rows, newOrders, receivable, attention, feedback] = await Promise.all([
    paymentsIn(actor, { from: first, to }),
    repository.countNewOrders(db(), shopId, from, to),
    repository.sumReceivable(db(), shopId),
    repository.countAttention(db(), shopId, new Date()),
    countFollowUp(shopId),
  ]);
  const current = rows.filter((row) => row.day >= from);
  const byMethod = { cash: 0, qris: 0, transfer: 0 };
  for (const row of current) byMethod[row.method] += row.amount;
  return {
    income: sum(current),
    previousIncome: sum(rows.filter((row) => row.day >= previous.from && row.day <= previous.to)),
    byMethod,
    series: seriesOf(rows, chartFrom, to),
    newOrders,
    receivable,
    attention: { ...attention, feedback },
  };
}

/** The day follows the clock of each branch, like on its own dashboard. */
export async function getAllShops(actor: Employee, period: Period): Promise<AllShops> {
  authorize(actor, "reports:read");
  const now = new Date();
  const rows = await Promise.all(
    (await listShops(actor)).map(async (shop) => {
      const [payments, newOrders, receivable, attention, expenses] = await Promise.all([
        paymentsIn({ shopId: shop.id, timeZone: shop.timeZone }, period),
        repository.countNewOrders(db(), shop.id, period.from, period.to),
        repository.sumReceivable(db(), shop.id),
        repository.countAttention(db(), shop.id, now),
        findExpenses(shop.id, period),
      ]);
      const { code, name } = shop;
      const expense = sum(expenses);
      return { code, name, income: sum(payments), newOrders, receivable, attention, expense };
    }),
  );
  const total = (key: "income" | "newOrders" | "receivable" | "expense") =>
    rows.reduce((all, row) => all + row[key], 0);
  return {
    income: total("income"),
    newOrders: total("newOrders"),
    receivable: total("receivable"),
    expense: total("expense"),
    shops: rows.map(({ receivable: _r, expense: _e, ...shop }) => shop),
  };
}

async function load(actor: ShopActor, period: Period) {
  const [payments, expenses] = await Promise.all([
    paymentsIn(actor, period),
    findExpenses(actor.shopId, period),
  ]);
  const paidByOrder = new Map<string, number>();
  for (const { orderId, amount } of payments)
    paidByOrder.set(orderId, (paidByOrder.get(orderId) ?? 0) + amount);
  const lines = await repository.listPayableLines(db(), [...paidByOrder.keys()]);
  const income = sum(payments);
  const expense = sum(expenses);
  const report: Report = {
    income,
    expense,
    difference: income - expense,
    incomeSeries: seriesOf(payments, period.from, period.to),
    expenseSeries: seriesOf(
      expenses.map(({ spentOn, amount }) => ({ day: spentOn, amount })),
      period.from,
      period.to,
    ),
    byService: incomeByService(paidByOrder, lines),
    byCategory: sumByCategory(expenses),
  };
  return { report, payments, expenses, timeZone: actor.timeZone, shopName: actor.shopName };
}

export async function getReport(actor: ShopActor, period: Period) {
  authorize(actor, "reports:read");
  return (await load(actor, period)).report;
}

/** The same numbers plus every row behind them. No customer names or phone numbers. */
export async function getReportDetails(actor: ShopActor, period: Period) {
  authorize(actor, "reports:read");
  const { payments, ...rest } = await load(actor, period);
  return {
    ...rest,
    payments: payments.map((row) => ({
      day: row.day,
      paidAt: row.paidAt,
      orderNumber: formatOrderNumber(row.orderDate, row.dailyNumber),
      method: row.method,
      amount: row.amount,
    })),
  };
}
export type ReportDetails = Awaited<ReturnType<typeof getReportDetails>>;
