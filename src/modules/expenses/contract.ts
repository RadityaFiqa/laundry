import { z } from "zod";
import { purchaseInput } from "@/modules/supplies/contract";
import { type Day, isDay } from "@/shared/lib/dates";

export const expenseCategorySchema = z.enum([
  "supplies",
  "utilities",
  "salary",
  "rent",
  "maintenance",
  "other",
]);
export type ExpenseCategory = z.infer<typeof expenseCategorySchema>;

export const expenseMethodSchema = z.enum(["cash", "transfer"]);

const daySchema = z.custom<Day>(isDay, "Tanggal belum benar.");

/** The longest range a screen may ask for. */
export const MAX_PERIOD_DAYS = 400;
export const periodInput = z
  .object({ from: daySchema, to: daySchema })
  .refine((period) => period.from <= period.to, "Tanggal akhir harus sesudah tanggal awal.")
  .refine(
    ({ from, to }) => Date.parse(to) - Date.parse(from) < MAX_PERIOD_DAYS * 86_400_000,
    `Paling panjang ${MAX_PERIOD_DAYS} hari.`,
  );
export type Period = z.output<typeof periodInput>;

export const expenseInput = z
  .object({
    /** Made on the phone, so sending it twice stores it once. */
    id: z.uuid(),
    category: expenseCategorySchema,
    amount: z.int("Isi jumlah uang.").min(1, "Isi jumlah uang.").max(1_000_000_000),
    spentOn: daySchema,
    method: expenseMethodSchema,
    notes: z.string().trim().max(120),
    /** Raises the stock in the same step. */
    purchase: purchaseInput.nullable(),
  })
  .refine((v) => !v.purchase || v.category === "supplies", "Bahan hanya untuk modal bahan.")
  .refine((v) => v.purchase || v.notes, {
    error: "Isi catatan, supaya nanti tahu ini untuk apa.",
    path: ["notes"],
  });
export type ExpenseInput = z.output<typeof expenseInput>;

export const expenseSchema = z.object({
  id: z.uuid(),
  spentOn: daySchema,
  category: expenseCategorySchema,
  description: z.string(),
  amount: z.int(),
  method: z.enum(["cash", "qris", "transfer"]),
  recordedBy: z.string(),
});
export type Expense = z.infer<typeof expenseSchema>;

export const expenseOverviewSchema = z.object({
  total: z.int(),
  byCategory: z.array(z.object({ category: expenseCategorySchema, amount: z.int() })),
  expenses: z.array(expenseSchema),
});

export const voidExpenseInput = z.object({
  id: z.uuid(),
  reason: z.string().trim().min(3, "Isi alasannya.").max(200),
});
