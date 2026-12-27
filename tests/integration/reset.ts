import { sql } from "drizzle-orm";
import { db } from "@/server/db/client";

/** Each test file starts from an empty database. */
export async function resetDatabase() {
  const { rows } = await db().execute<{ name: string }>(
    sql`select quote_ident(tablename) as name from pg_tables where schemaname = 'public'`,
  );
  await db().execute(
    sql.raw(`truncate ${rows.map((r) => r.name).join(", ")} restart identity cascade`),
  );
}
