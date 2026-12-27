import { getExpenses, recordExpense, voidExpense } from "@/modules/expenses";
import {
  expenseInput,
  expenseOverviewSchema,
  periodInput,
  voidExpenseInput,
} from "@/modules/expenses/contract";
import { router, shopProcedure } from "../init";

export const expensesRouter = router({
  list: shopProcedure
    .input(periodInput)
    .output(expenseOverviewSchema)
    .query(({ ctx, input }) => getExpenses(ctx.actor, input)),

  record: shopProcedure
    .input(expenseInput)
    .mutation(({ ctx, input: { shop: _shop, ...input } }) => recordExpense(ctx.actor, input)),

  void: shopProcedure
    .input(voidExpenseInput)
    .mutation(({ ctx, input }) => voidExpense(ctx.actor, input.id, input.reason)),
});
