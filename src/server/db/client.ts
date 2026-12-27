import "server-only";
import { sql } from "drizzle-orm";
import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { env } from "../env";
import * as schema from "./schema";

export type Database = NodePgDatabase<typeof schema>;
export type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0];
/** Repositories accept either, so the service decides where a transaction starts. */
export type Executor = Database | Transaction;

const store = globalThis as unknown as { __pool?: Pool };

function pool() {
  store.__pool ??= new Pool({ connectionString: env().DATABASE_URL, max: 10 });
  return store.__pool;
}

let instance: Database | undefined;
export function db(): Database {
  instance ??= drizzle(pool(), { schema });
  return instance;
}

/** Every write goes through here, so the change log knows who did it. */
export function inTransaction<T>(actorId: string | null, run: (tx: Transaction) => Promise<T>) {
  return db().transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.actor_id', ${actorId ?? ""}, true)`);
    return run(tx);
  });
}

export async function closeDb() {
  await store.__pool?.end();
  store.__pool = undefined;
  instance = undefined;
}
