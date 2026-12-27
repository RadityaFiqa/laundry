import "server-only";
import { authorize, type Employee } from "@/modules/identity";
import { db, type Executor, inTransaction } from "@/server/db/client";
import { AppError } from "@/shared/lib/app-error";
import type { CountInput, Supply, SupplyInput } from "./contract";
import * as repository from "./repository";

export async function listSupplies(actor: Employee): Promise<Supply[]> {
  authorize(actor, "supplies:manage");
  const rows = await repository.list(db());
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    unit: row.unit,
    lowStockThreshold: Number(row.lowStockThreshold),
    isActive: row.isActive,
    onHand: Number(row.onHand),
    isLow: row.isActive && row.isLow === true,
  }));
}

export async function saveSupply(actor: Employee, id: string | null, input: SupplyInput) {
  authorize(actor, "supplies:manage");
  await inTransaction(actor.id, async (tx) => {
    const same = await repository.findByName(tx, input.name);
    if (same && same.id !== id) throw new AppError("CONFLICT", "Nama bahan ini sudah ada.");
    if (id === null) return repository.insert(tx, input);
    if (!(await repository.update(tx, id, input)))
      throw new AppError("NOT_FOUND", "Bahan tidak ditemukan.");
  });
}

/** Stores the difference with what the history adds up to, so the history stays complete. */
export async function countSupplies(actor: Employee, { counts }: CountInput) {
  authorize(actor, "supplies:manage");
  await inTransaction(actor.id, async (tx) => {
    // Same order every time, so two counts never wait for each other in a circle.
    for (const { id, onHand } of [...counts].sort((a, b) => a.id.localeCompare(b.id))) {
      if (!(await repository.lock(tx, id)))
        throw new AppError("NOT_FOUND", "Bahan tidak ditemukan.");
      const difference = Math.round((onHand - (await repository.onHandOf(tx, id))) * 100) / 100;
      if (difference !== 0)
        await repository.insertMovement(tx, {
          supplyId: id,
          kind: "adjustment",
          quantity: String(difference),
          recordedBy: actor.id,
        });
    }
  });
}

/** For the expenses module, inside the transaction that stores the expense. */
export async function getSupplyForPurchase(tx: Executor, id: string) {
  const supply = await repository.lock(tx, id);
  if (!supply?.isActive) throw new AppError("NOT_FOUND", "Bahan tidak ditemukan.");
  return supply;
}

export const addPurchase = (
  tx: Executor,
  row: { supplyId: string; quantity: number; expenseId: string; recordedBy: string },
) => repository.insertMovement(tx, { ...row, kind: "purchase", quantity: String(row.quantity) });
