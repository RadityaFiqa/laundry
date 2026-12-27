import "server-only";
import { and, between, desc, eq, isNull } from "drizzle-orm";
import type { Executor } from "@/server/db/client";
import { employees, expenses } from "@/server/db/schema";
import type { Period } from "./contract";

type NewExpense = Pick<
  typeof expenses.$inferInsert,
  "shopId" | "id" | "spentOn" | "category" | "description" | "amount" | "method" | "recordedBy"
>;

/** False when this ID is already stored. */
export async function insert(db: Executor, row: NewExpense) {
  const rows = await db
    .insert(expenses)
    .values(row)
    .onConflictDoNothing({ target: expenses.id })
    .returning({ id: expenses.id });
  return rows.length > 0;
}

export async function findById(db: Executor, shopId: string, id: string) {
  const [row] = await db
    .select()
    .from(expenses)
    .where(and(eq(expenses.shopId, shopId), eq(expenses.id, id)));
  return row;
}

export const list = (db: Executor, shopId: string, { from, to }: Period) =>
  db
    .select({
      id: expenses.id,
      spentOn: expenses.spentOn,
      category: expenses.category,
      description: expenses.description,
      amount: expenses.amount,
      method: expenses.method,
      recordedBy: employees.name,
    })
    .from(expenses)
    .innerJoin(employees, eq(employees.id, expenses.recordedBy))
    .where(
      and(
        eq(expenses.shopId, shopId),
        between(expenses.spentOn, from, to),
        isNull(expenses.voidedAt),
      ),
    )
    .orderBy(desc(expenses.spentOn), desc(expenses.recordedAt));

export async function markVoided(
  db: Executor,
  shopId: string,
  id: string,
  values: { voidedBy: string; voidReason: string },
) {
  const rows = await db
    .update(expenses)
    .set({ ...values, voidedAt: new Date() })
    .where(and(eq(expenses.shopId, shopId), eq(expenses.id, id), isNull(expenses.voidedAt)))
    .returning({ id: expenses.id });
  return rows.length > 0;
}
