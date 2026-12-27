import writeExcelFile from "write-excel-file/node";
import { METHOD_LABEL } from "@/features/payments/labels";
import type { Expense, Period } from "@/modules/expenses/contract";
import type { Report } from "@/modules/reports/contract";
import type { Day } from "@/shared/lib/dates";
import { formatRange, formatTime } from "@/shared/lib/format";
import { EXPENSE_CATEGORY_LABEL, incomeGroupLabel } from "./labels";

type Details = {
  report: Report;
  payments: {
    day: Day;
    paidAt: Date;
    orderNumber: string;
    method: "cash" | "qris" | "transfer";
    amount: number;
  }[];
  expenses: Expense[];
  timeZone: string;
  shopName: string;
};

const money = (value: number) => ({ value, type: Number, format: "#,##0" });
const date = (day: Day) => ({
  value: new Date(`${day}T00:00:00Z`),
  type: Date,
  format: "dd/mm/yyyy",
});
const bold = (value: string) => ({ value, fontWeight: "bold" as const });

/** Runs on the server only, for the download. */
export function reportWorkbook(details: Details, period: Period) {
  const { report, payments, expenses, timeZone, shopName } = details;
  return writeExcelFile([
    {
      sheet: "Ringkasan",
      columns: [{ width: 28 }, { width: 18 }],
      data: [
        [bold(`Laporan ${shopName}`)],
        [formatRange(period.from, period.to)],
        [],
        ["Uang masuk", money(report.income)],
        ["Pengeluaran", money(report.expense)],
        [bold("Selisih"), money(report.difference)],
        [],
        [bold("Uang masuk per layanan")],
        ...report.byService.map((group) => [incomeGroupLabel(group), money(group.amount)]),
        [],
        [bold("Pengeluaran per jenis")],
        ...report.byCategory.map((row) => [
          EXPENSE_CATEGORY_LABEL[row.category],
          money(row.amount),
        ]),
      ],
    },
    {
      sheet: "Uang masuk",
      columns: [{ width: 13 }, { width: 8 }, { width: 13 }, { width: 13 }, { width: 15 }],
      data: [
        ["Tanggal", "Jam", "Nota", "Cara bayar", "Jumlah"].map(bold),
        ...payments.map((row) => [
          date(row.day),
          formatTime(row.paidAt, timeZone),
          row.orderNumber,
          METHOD_LABEL[row.method],
          money(row.amount),
        ]),
      ],
    },
    {
      sheet: "Pengeluaran",
      columns: [{ width: 13 }, { width: 16 }, { width: 40 }, { width: 13 }, { width: 15 }],
      data: [
        ["Tanggal", "Jenis", "Keterangan", "Cara bayar", "Jumlah"].map(bold),
        ...expenses.map((row) => [
          date(row.spentOn),
          EXPENSE_CATEGORY_LABEL[row.category],
          row.description,
          METHOD_LABEL[row.method],
          money(row.amount),
        ]),
      ],
    },
  ]).toBuffer();
}
