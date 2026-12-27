import "server-only";
import { sql } from "drizzle-orm";
import { db } from "../db/client";
import { logError } from "../log";

export async function isHealthy() {
  try {
    await db().execute(sql`select 1`);
    return true;
  } catch (error) {
    logError({ path: "health" }, error);
    return false;
  }
}
