import "server-only";
import { authorize, type ShopActor } from "@/modules/identity";
import { addPurchase, getSupplyForPurchase } from "@/modules/supplies";
import { db, inTransaction } from "@/server/db/client";
import { AppError } from "@/shared/lib/app-error";
import { dayOf } from "@/shared/lib/dates";
import { formatNumber } from "@/shared/lib/format";
import type { Expense, ExpenseInput, Period } from "./contract";
import { sumByCategory } from "./domain";
import * as repository from "./repository";

/** Buying supplies stores the expense and raises the stock together, or neither. */
export async function recordExpense(actor: ShopActor, { purchase, notes, ...input }: ExpenseInput) {
  authorize(actor, "expenses:manage");
  await inTransaction(actor.id, async (tx) => {
    if (input.spentOn > dayOf(new Date(), actor.timeZone))
      throw new AppError(
        "RULE_VIOLATION",
        "Tanggalnya belum tiba. Pilih hari ini atau sebelumnya.",
      );
    const supply = purchase && (await getSupplyForPurchase(tx, actor.shopId, purchase.id));
    const bought = supply && `${supply.name}, ${formatNumber(purchase.quantity)} ${supply.unit}`;
    const row = {
      ...input,
      shopId: actor.shopId,
      description: bought ? (notes ? `${bought} (${notes})` : bought) : notes,
      recordedBy: actor.id,
    };
    if (await repository.insert(tx, row)) {
      if (purchase)
        await addPurchase(tx, {
          shopId: actor.shopId,
          supplyId: purchase.id,
          quantity: purchase.quantity,
          expenseId: input.id,
          recordedBy: actor.id,
        });
      return;
    }
    const stored = await repository.findById(tx, actor.shopId, input.id);
    const fields = ["spentOn", "category", "description", "amount", "method"] as const;
    if (!stored || fields.some((field) => stored[field] !== row[field]))
      throw new AppError("CONFLICT", "Pengeluaran ini sudah tersimpan dengan isi yang berbeda.");
  });
}

/** For the reports module, which checks the role. */
export const findExpenses = (shopId: string, period: Period): Promise<Expense[]> =>
  repository.list(db(), shopId, period);

export async function getExpenses(actor: ShopActor, period: Period) {
  authorize(actor, "expenses:manage");
  const expenses = await findExpenses(actor.shopId, period);
  return {
    total: expenses.reduce((sum, expense) => sum + expense.amount, 0),
    byCategory: sumByCategory(expenses),
    expenses,
  };
}

/** The stock it added is taken back too, because `supply_levels` skips voided expenses. */
export async function voidExpense(actor: ShopActor, id: string, reason: string) {
  authorize(actor, "expenses:manage");
  await inTransaction(actor.id, async (tx) => {
    if (
      !(await repository.markVoided(tx, actor.shopId, id, {
        voidedBy: actor.id,
        voidReason: reason,
      }))
    )
      throw new AppError("CONFLICT", "Pengeluaran ini sudah dibatalkan atau tidak ada.");
  });
}
