import type { ExpenseCategory } from "@/modules/expenses/contract";

export const EXPENSE_CATEGORY_LABEL: Record<ExpenseCategory, string> = {
  supplies: "Modal bahan",
  utilities: "Listrik, air",
  salary: "Gaji",
  rent: "Sewa",
  maintenance: "Perawatan",
  other: "Lainnya",
};
