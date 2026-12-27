import "server-only";
import { authorize, type Employee } from "@/modules/identity";
import { getShop } from "@/modules/shop";
import { addPurchase, getSupplyForPurchase } from "@/modules/supplies";
import { db, inTransaction } from "@/server/db/client";
import { AppError } from "@/shared/lib/app-error";
import { dayOf } from "@/shared/lib/dates";
import { formatNumber } from "@/shared/lib/format";
import type { Expense, ExpenseInput, Period } from "./contract";
import { sumByCategory } from "./domain";
import * as repository from "./repository";

/** Buying supplies stores the expense and raises the stock together, or neither. */
export async function recordExpense(actor: Employee, { purchase, notes, ...input }: ExpenseInput) {
  authorize(actor, "expenses:manage");
  await inTransaction(actor.id, async (tx) => {
    const { timeZone } = await getShop(tx);
    if (input.spentOn > dayOf(new Date(), timeZone))
      throw new AppError(
        "RULE_VIOLATION",
        "Tanggalnya belum tiba. Pilih hari ini atau sebelumnya.",
      );
    const supply = purchase && (await getSupplyForPurchase(tx, purchase.id));
    const bought = supply && `${supply.name}, ${formatNumber(purchase.quantity)} ${supply.unit}`;
    const row = {
      ...input,
      description: bought ? (notes ? `${bought} (${notes})` : bought) : notes,
      recordedBy: actor.id,
    };
    if (await repository.insert(tx, row)) {
      if (purchase)
        await addPurchase(tx, {
          supplyId: purchase.id,
          quantity: purchase.quantity,
          expenseId: input.id,
          recordedBy: actor.id,
        });
      return;
    }
    const stored = await repository.findById(tx, input.id);
    const fields = ["spentOn", "category", "description", "amount", "method"] as const;
    if (!stored || fields.some((field) => stored[field] !== row[field]))
      throw new AppError("CONFLICT", "Pengeluaran ini sudah tersimpan dengan isi yang berbeda.");
  });
}

/** For the reports module, which checks the role. */
export const findExpenses = (period: Period): Promise<Expense[]> => repository.list(db(), period);

export async function getExpenses(actor: Employee, period: Period) {
  authorize(actor, "expenses:manage");
  const expenses = await findExpenses(period);
  return {
    total: expenses.reduce((sum, expense) => sum + expense.amount, 0),
    byCategory: sumByCategory(expenses),
    expenses,
  };
}

/** The stock it added is taken back too, because `supply_levels` skips voided expenses. */
export async function voidExpense(actor: Employee, id: string, reason: string) {
  authorize(actor, "expenses:manage");
  await inTransaction(actor.id, async (tx) => {
    if (!(await repository.markVoided(tx, id, { voidedBy: actor.id, voidReason: reason })))
      throw new AppError("CONFLICT", "Pengeluaran ini sudah dibatalkan atau tidak ada.");
  });
}
