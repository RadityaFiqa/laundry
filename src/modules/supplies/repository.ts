import "server-only";
import { asc, eq, getTableColumns, sql } from "drizzle-orm";
import type { Executor } from "@/server/db/client";
import { supplies, supplyLevels, supplyMovements } from "@/server/db/schema";
import type { SupplyInput } from "./contract";

export const list = (db: Executor) =>
  db
    .select({
      ...getTableColumns(supplies),
      onHand: supplyLevels.onHand,
      isLow: supplyLevels.isLow,
    })
    .from(supplies)
    .innerJoin(supplyLevels, eq(supplyLevels.supplyId, supplies.id))
    .orderBy(asc(supplies.createdAt), asc(supplies.name));

/** Purchases and counts of the same supply wait for each other here. */
export async function lock(tx: Executor, id: string) {
  const [row] = await tx.select().from(supplies).where(eq(supplies.id, id)).for("update");
  return row;
}

export async function onHandOf(db: Executor, id: string) {
  const [row] = await db
    .select({ onHand: supplyLevels.onHand })
    .from(supplyLevels)
    .where(eq(supplyLevels.supplyId, id));
  return Number(row?.onHand ?? 0);
}

const sameName = (name: string) => sql`lower(${supplies.name}) = lower(${name})`;
export async function findByName(db: Executor, name: string) {
  const [row] = await db.select({ id: supplies.id }).from(supplies).where(sameName(name));
  return row;
}

const toRow = ({ lowStockThreshold, ...input }: SupplyInput) => ({
  ...input,
  lowStockThreshold: String(lowStockThreshold),
});
export async function insert(db: Executor, input: SupplyInput) {
  await db.insert(supplies).values(toRow(input));
}
export async function update(db: Executor, id: string, input: SupplyInput) {
  const rows = await db
    .update(supplies)
    .set(toRow(input))
    .where(eq(supplies.id, id))
    .returning({ id: supplies.id });
  return rows.length > 0;
}

export async function insertMovement(
  db: Executor,
  row: {
    supplyId: string;
    kind: "purchase" | "adjustment";
    quantity: string;
    expenseId?: string;
    recordedBy: string;
  },
) {
  await db.insert(supplyMovements).values(row);
}
