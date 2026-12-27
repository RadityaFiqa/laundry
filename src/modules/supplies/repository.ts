import "server-only";
import { and, asc, eq, getTableColumns, sql } from "drizzle-orm";
import type { Executor } from "@/server/db/client";
import { supplies, supplyLevels, supplyMovements } from "@/server/db/schema";
import type { SupplyInput } from "./contract";

export const list = (db: Executor, shopId: string) =>
  db
    .select({
      ...getTableColumns(supplies),
      onHand: supplyLevels.onHand,
      isLow: supplyLevels.isLow,
    })
    .from(supplies)
    .innerJoin(supplyLevels, eq(supplyLevels.supplyId, supplies.id))
    .where(eq(supplies.shopId, shopId))
    .orderBy(asc(supplies.createdAt), asc(supplies.name));

const inShop = (shopId: string, id: string) =>
  and(eq(supplies.shopId, shopId), eq(supplies.id, id));

/** Purchases and counts of the same supply wait for each other here. */
export async function lock(tx: Executor, shopId: string, id: string) {
  const [row] = await tx.select().from(supplies).where(inShop(shopId, id)).for("update");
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
export async function findByName(db: Executor, shopId: string, name: string) {
  const [row] = await db
    .select({ id: supplies.id })
    .from(supplies)
    .where(and(eq(supplies.shopId, shopId), sameName(name)));
  return row;
}

const toRow = ({ lowStockThreshold, ...input }: SupplyInput) => ({
  ...input,
  lowStockThreshold: String(lowStockThreshold),
});
export async function insert(db: Executor, shopId: string, input: SupplyInput) {
  await db.insert(supplies).values({ shopId, ...toRow(input) });
}
export async function update(db: Executor, shopId: string, id: string, input: SupplyInput) {
  const rows = await db
    .update(supplies)
    .set(toRow(input))
    .where(inShop(shopId, id))
    .returning({ id: supplies.id });
  return rows.length > 0;
}

export async function insertMovement(
  db: Executor,
  row: {
    shopId: string;
    supplyId: string;
    kind: "purchase" | "adjustment";
    quantity: string;
    expenseId?: string;
    recordedBy: string;
  },
) {
  await db.insert(supplyMovements).values(row);
}
