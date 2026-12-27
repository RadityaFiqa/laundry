import { getExpenses, recordExpense, voidExpense } from "@/modules/expenses";
import {
  expenseInput,
  expenseOverviewSchema,
  periodInput,
  voidExpenseInput,
} from "@/modules/expenses/contract";
import { employeeProcedure, router } from "../init";

export const expensesRouter = router({
  list: employeeProcedure
    .input(periodInput)
    .output(expenseOverviewSchema)
    .query(({ ctx, input }) => getExpenses(ctx.actor, input)),

  record: employeeProcedure
    .input(expenseInput)
    .mutation(({ ctx, input }) => recordExpense(ctx.actor, input)),

  void: employeeProcedure
    .input(voidExpenseInput)
    .mutation(({ ctx, input }) => voidExpense(ctx.actor, input.id, input.reason)),
});
