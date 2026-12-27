import type { Expense } from "./contract";

/** Largest first. Categories without expenses are left out. */
export function sumByCategory(expenses: Pick<Expense, "category" | "amount">[]) {
  const sums = new Map<Expense["category"], number>();
  for (const { category, amount } of expenses)
    sums.set(category, (sums.get(category) ?? 0) + amount);
  return [...sums]
    .map(([category, amount]) => ({ category, amount }))
    .sort((a, b) => b.amount - a.amount);
}
