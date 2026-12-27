import "server-only";
import { findExpenses, sumByCategory } from "@/modules/expenses";
import type { Period } from "@/modules/expenses/contract";
import { countFollowUp } from "@/modules/feedback";
import { authorize, type Employee } from "@/modules/identity";
import { getShop } from "@/modules/shop";
import { db } from "@/server/db/client";
import { addDays, dayOf, daysBetween, instantAt } from "@/shared/lib/dates";
import { formatOrderNumber } from "@/shared/lib/order-number";
import type { Dashboard, Report } from "./contract";
import { incomeByService, seriesOf } from "./domain";
import * as repository from "./repository";

const sum = (rows: { amount: number }[]) => rows.reduce((total, row) => total + row.amount, 0);

/** A day runs from midnight to midnight on the shop's clock. */
async function paymentsIn({ from, to }: Period, timeZone: string) {
  const rows = await repository.listPayments(
    db(),
    instantAt(from, "00:00", timeZone),
    instantAt(addDays(to, 1), "00:00", timeZone),
  );
  return rows.map((row) => ({ ...row, day: dayOf(row.paidAt, timeZone) }));
}

export async function getDashboard(actor: Employee, period: Period): Promise<Dashboard> {
  authorize(actor, "reports:read");
  const { timeZone } = await getShop();
  const { from, to } = period;
  const days = daysBetween(from, to) + 1;
  const previous = { from: addDays(from, -days), to: addDays(from, -1) };
  // One day on its own makes no chart, so it is shown at the end of its week.
  const chartFrom = days === 1 ? addDays(to, -6) : from;
  const first = days === 1 ? chartFrom : previous.from;
  const [rows, newOrders, receivable, attention, feedback] = await Promise.all([
    paymentsIn({ from: first, to }, timeZone),
    repository.countNewOrders(db(), from, to),
    repository.sumReceivable(db()),
    repository.countAttention(db(), new Date()),
    countFollowUp(),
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

async function load(period: Period) {
  const { timeZone, name } = await getShop();
  const [payments, expenses] = await Promise.all([
    paymentsIn(period, timeZone),
    findExpenses(period),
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
  return { report, payments, expenses, timeZone, shopName: name };
}

export async function getReport(actor: Employee, period: Period) {
  authorize(actor, "reports:read");
  return (await load(period)).report;
}

/** The same numbers plus every row behind them. No customer names or phone numbers. */
export async function getReportDetails(actor: Employee, period: Period) {
  authorize(actor, "reports:read");
  const { payments, ...rest } = await load(period);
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
