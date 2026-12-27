import { randomUUID } from "node:crypto";
import { sql } from "drizzle-orm";
import type { CreateOrderInput } from "@/modules/orders/contract";
import { db } from "@/server/db/client";
import { seed } from "../../scripts/seed-data";

/** Test files share one database, so each starts by emptying it. */
export async function freshSeed() {
  const { rows } = await db().execute<{ name: string }>(
    sql`select quote_ident(tablename) as name from pg_tables where schemaname = 'public'`,
  );
  await db().execute(
    sql.raw(`truncate ${rows.map((row) => row.name).join(", ")} restart identity`),
  );
  return seed();
}

export const fulfilled = (results: PromiseSettledResult<unknown>[]) =>
  results.filter((result) => result.status === "fulfilled").length;

/** Runs a fresh order through the module, with one line of the first service unless told otherwise. */
export function orderInput(
  data: Awaited<ReturnType<typeof freshSeed>>,
  changes: Partial<CreateOrderInput> = {},
): CreateOrderInput {
  return {
    id: randomUUID(),
    customerId: data.orders[2]?.customerId ?? "",
    items: [{ kind: "service", id: data.services[0]?.id ?? "", quantity: 3 }],
    benefit: null,
    dueOn: null,
    bagCount: 1,
    notes: null,
    payment: null,
    expectedTotal: 24_000,
    ...changes,
  };
}

export const cash = (amount: number) => ({ id: randomUUID(), method: "cash" as const, amount });
