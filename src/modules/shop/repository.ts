import "server-only";
import { eq } from "drizzle-orm";
import type { Executor } from "@/server/db/client";
import { shop } from "@/server/db/schema";

export async function findShop(db: Executor) {
  const [row] = await db.select().from(shop);
  return row;
}

export async function updateShop(db: Executor, values: Partial<typeof shop.$inferInsert>) {
  await db.update(shop).set(values).where(eq(shop.id, 1));
}
