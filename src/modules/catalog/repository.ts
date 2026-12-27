import "server-only";
import { asc, eq } from "drizzle-orm";
import type { Executor } from "@/server/db/client";
import { services } from "@/server/db/schema";
import type { ServiceInput } from "./contract";

export function listServices(db: Executor) {
  return db
    .select({
      id: services.id,
      name: services.name,
      unit: services.unit,
      price: services.price,
      turnaroundDays: services.turnaroundDays,
      isActive: services.isActive,
    })
    .from(services)
    .orderBy(asc(services.unit), asc(services.createdAt), asc(services.name));
}

export async function insertService(db: Executor, input: ServiceInput) {
  await db.insert(services).values(input);
}

export async function updateService(db: Executor, id: string, input: ServiceInput) {
  const rows = await db
    .update(services)
    .set(input)
    .where(eq(services.id, id))
    .returning({ id: services.id });
  return rows.length === 1;
}
